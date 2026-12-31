#!/usr/bin/env python3
"""Build the Bladebound hero models from the Quaternius CC0 packs.

Run by .github/workflows/models.yml. It can also be run by hand:

    python3 tools/build_models.py --out assets/characters

What it does:
  1. Downloads three free packs from itch.io (no login is needed):
       - Universal Base Characters      (male and female bodies)
       - Universal Animation Library    (clips)
       - Universal Animation Library 2  (sword combo, block, guard clips)
  2. Resizes the body textures to 512 px and converts them to WebP.
  3. Merges the selected clips into one small animation file, with no mesh.
  4. Writes hero-male.glb, hero-female.glb and hero-anims.glb to --out.

Only Python's standard library is used, plus Node (npx) for @gltf-transform/cli.
Any failed download stops the script with a non-zero exit code.
"""

import argparse
import http.cookiejar
import json
import os
import re
import shutil
import struct
import subprocess
import sys
import tempfile
import time
import urllib.parse
import urllib.request
import zipfile
from pathlib import Path

GT_VERSION = "@gltf-transform/cli@4.5.1"
TEXTURE_SIZE = 512
WEBP_QUALITY = 82
USER_AGENT = "Mozilla/5.0 (Bladebound model builder; github.com/zac-afk1/bladebound)"

# itch.io page name -> what we need from it
PACKS = {
    "base": "universal-base-characters",
    "ual1": "universal-animation-library",
    "ual2": "universal-animation-library-2",
}

# Source clip name -> name used by the game. Clips come from UAL1 and UAL2.
CLIPS = {
    "Idle_Loop": "Idle",
    "Walk_Loop": "Walk",
    "Sprint_Loop": "Run",
    "Roll": "Roll",
    "Sword_Attack": "Attack",
    "Sword_Idle": "SwordIdle",
    "Sword_Block": "Block",
    "Hit_Chest": "Hit",
    "Hit_Head": "HitHead",
    "Death01": "Death",
    "Spell_Simple_Shoot": "Cast",
    "Sword_Regular_A": "Slash_A",
    "Sword_Regular_B": "Slash_B",
    "Sword_Regular_C": "Slash_C",
    "Sword_Heavy_Combo": "Heavy",
    "Hit_Knockback": "Knockback",
    "Idle_Shield_Loop": "GuardIdle",
}


def log(msg):
    print(f"[build_models] {msg}", flush=True)


def fail(msg):
    print(f"[build_models] ERROR: {msg}", file=sys.stderr, flush=True)
    sys.exit(1)


# ---------------------------------------------------------------- itch.io download

class Itch:
    """Free download from an itch.io page that offers a 'No thanks, just download' option."""

    def __init__(self):
        jar = http.cookiejar.CookieJar()
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
        self.opener.addheaders = [("User-Agent", USER_AGENT)]

    def get(self, url):
        with self.opener.open(url, timeout=90) as r:
            return r.read().decode("utf-8", "ignore")

    def post(self, url, data):
        body = urllib.parse.urlencode(data).encode()
        req = urllib.request.Request(url, data=body, headers={"User-Agent": USER_AGENT})
        with self.opener.open(req, timeout=90) as r:
            return r.read().decode("utf-8", "ignore")

    def download_pack(self, slug, dest_dir, want):
        """Download the Standard zip of one pack into dest_dir. Returns the saved zip path."""
        base = f"https://quaternius.itch.io/{slug}"
        page = self.get(base)
        m = re.search(r'name="csrf_token" value="([^"]+)"', page)
        if not m:
            fail(f"{slug}: no download form found on the itch.io page (the page layout may have changed).")
        csrf = m.group(1)
        try:
            info = json.loads(self.post(base + "/download_url", {"csrf_token": csrf}))
        except Exception as err:
            fail(f"{slug}: itch.io did not return a download link ({err}).")
        if "url" not in info:
            fail(f"{slug}: itch.io download link missing: {info}")
        dl_page = self.get(info["url"])
        uploads = re.findall(r'data-upload_id="(\d+)"', dl_page)
        names = re.findall(r'<strong class="name" title="([^"]+)"', dl_page)
        if not uploads or len(uploads) != len(names):
            fail(f"{slug}: could not read the upload list from the itch.io download page.")
        pick = None
        for uid, name in zip(uploads, names):
            low = name.lower()
            if want in low and low.endswith(".zip"):
                pick = (uid, name)
                break
        if pick is None and len(uploads) == 1:
            pick = (uploads[0], names[0])
        if pick is None:
            fail(f"{slug}: no upload matching '{want}' among {names}")
        uid, name = pick
        try:
            link = json.loads(self.post(f"{base}/file/{uid}?source=game_download", {"csrf_token": csrf}))
        except Exception as err:
            fail(f"{slug}: itch.io did not return a file link ({err}).")
        if "url" not in link:
            fail(f"{slug}: file link missing for {name}: {link}")
        safe = re.sub(r"[^A-Za-z0-9._-]+", "_", name)
        dest = Path(dest_dir) / safe
        log(f"downloading {name} from {slug} ...")
        req = urllib.request.Request(link["url"], headers={"User-Agent": USER_AGENT})
        with self.opener.open(req, timeout=300) as r, open(dest, "wb") as f:
            shutil.copyfileobj(r, f, 1024 * 256)
        if dest.stat().st_size < 100_000:
            fail(f"{slug}: downloaded file is too small ({dest.stat().st_size} bytes).")
        log(f"  saved {dest.name} ({dest.stat().st_size / 1048576:.1f} MB)")
        return dest


def download_with_retry(itch, slug, dest_dir, want, attempts=3):
    last = None
    for i in range(1, attempts + 1):
        try:
            return itch.download_pack(slug, dest_dir, want)
        except SystemExit:
            raise
        except Exception as err:
            last = err
            log(f"  attempt {i} for {slug} failed: {err}")
            time.sleep(3 * i)
    fail(f"could not download pack '{slug}' after {attempts} attempts: {last}")


# ---------------------------------------------------------------- glb helpers

def read_glb(path):
    with open(path, "rb") as f:
        magic, _ver, _length = struct.unpack("<4sII", f.read(12))
        if magic != b"glTF":
            fail(f"{path} is not a GLB file.")
        clen, _ctype = struct.unpack("<II", f.read(8))
        j = json.loads(f.read(clen))
        blen, _btype = struct.unpack("<II", f.read(8))
        b = f.read(blen)
    return j, b


def write_glb(path, j, b):
    jb = json.dumps(j, separators=(",", ":")).encode()
    jb += b" " * (4 - len(jb) % 4)
    b += b"\0" * (4 - len(b) % 4)
    with open(path, "wb") as f:
        f.write(struct.pack("<4sII", b"glTF", 2, 12 + 8 + len(jb) + 8 + len(b)))
        f.write(struct.pack("<II", len(jb), 0x4E4F534A))
        f.write(jb)
        f.write(struct.pack("<II", len(b), 0x004E4942))
        f.write(b)


def count_tris(j):
    tris = 0
    for mesh in j.get("meshes", []):
        for prim in mesh["primitives"]:
            if "indices" in prim:
                tris += j["accessors"][prim["indices"]]["count"] // 3
            else:
                tris += j["accessors"][prim["attributes"]["POSITION"]]["count"] // 3
    return tris


# ---------------------------------------------------------------- animation merge

def merge_animations(sources, out_path):
    """Take the selected clips from the source GLBs and write one animation-only GLB."""
    out = {
        "asset": {"version": "2.0", "generator": "Bladebound model builder (Quaternius UAL 1+2, CC0)"},
        "scene": 0,
        "scenes": [{"nodes": []}],
        "nodes": [],
        "animations": [],
        "accessors": [],
        "bufferViews": [],
        "buffers": [{"byteLength": 0}],
    }
    buf = bytearray()
    name_to_idx = {}
    found = set()

    def node_idx(name):
        if name not in name_to_idx:
            name_to_idx[name] = len(out["nodes"])
            out["nodes"].append({"name": name})
        return name_to_idx[name]

    for src in sources:
        j, b = read_glb(src)
        for anim in j.get("animations", []):
            src_name = anim["name"]
            if src_name not in CLIPS:
                continue
            accmap = {}
            bvmap = {}
            samplers = []
            channels = []

            def copy_acc(ai):
                if ai in accmap:
                    return accmap[ai]
                acc = j["accessors"][ai]
                bv = j["bufferViews"][acc["bufferView"]]
                nacc = dict(acc)
                if acc["bufferView"] not in bvmap:
                    nbv = {k: v for k, v in bv.items() if k != "byteOffset"}
                    nbv["byteOffset"] = len(buf)
                    start = bv.get("byteOffset", 0)
                    buf.extend(b[start:start + bv["byteLength"]])
                    nbv["buffer"] = 0
                    bvmap[acc["bufferView"]] = len(out["bufferViews"])
                    out["bufferViews"].append(nbv)
                nacc["bufferView"] = bvmap[acc["bufferView"]]
                out["accessors"].append(nacc)
                accmap[ai] = len(out["accessors"]) - 1
                return accmap[ai]

            for s in anim["samplers"]:
                samplers.append({
                    "input": copy_acc(s["input"]),
                    "output": copy_acc(s["output"]),
                    "interpolation": s.get("interpolation", "LINEAR"),
                })
            for c in anim["channels"]:
                t = c["target"]
                channels.append({
                    "sampler": c["sampler"],
                    "target": {"node": node_idx(j["nodes"][t["node"]]["name"]), "path": t["path"]},
                })
            out["animations"].append({"name": CLIPS[src_name], "samplers": samplers, "channels": channels})
            found.add(src_name)

    missing = sorted(set(CLIPS) - found)
    if missing:
        fail(f"animation clips missing from the downloaded packs: {', '.join(missing)}")
    out["scenes"][0]["nodes"] = list(range(len(out["nodes"])))
    out["buffers"][0]["byteLength"] = len(buf)
    write_glb(out_path, out, bytes(buf))
    return len(out["animations"]), len(buf)


# ---------------------------------------------------------------- texture optimisation

def run(cmd, **kw):
    log("$ " + " ".join(str(c) for c in cmd))
    res = subprocess.run([str(c) for c in cmd], **kw)
    if res.returncode != 0:
        fail(f"command failed with exit code {res.returncode}: {' '.join(str(c) for c in cmd)}")


def optimise_body(src, out_path, work_dir):
    """Resize textures to 512 px and convert them to WebP, keeping the rig and mesh."""
    if shutil.which("npx") is None:
        fail("npx (Node.js) is needed for @gltf-transform/cli. Install Node 20 or newer.")
    tmp = Path(work_dir) / ("resize_" + out_path.name)
    env = dict(os.environ, NPM_CONFIG_UPDATE_NOTIFIER="false", NPM_CONFIG_FUND="false", NPM_CONFIG_AUDIT="false")
    base = ["npx", "--yes", GT_VERSION]
    run(base + ["resize", "--width", TEXTURE_SIZE, "--height", TEXTURE_SIZE, src, tmp], env=env)
    run(base + ["webp", "--quality", WEBP_QUALITY, tmp, out_path], env=env)


# ---------------------------------------------------------------- main

def find_file(root, name):
    hits = sorted(Path(root).rglob(name))
    if not hits:
        fail(f"{name} not found in {root}")
    return hits[0]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="assets/characters", help="output folder for the glb files")
    ap.add_argument("--work", default=None, help="folder for the downloaded zips (default: a temp folder)")
    args = ap.parse_args()

    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)
    work = Path(args.work) if args.work else Path(tempfile.mkdtemp(prefix="bladebound-models-"))
    work.mkdir(parents=True, exist_ok=True)
    log(f"work folder: {work}")

    itch = Itch()
    zips = {}
    for key, slug in PACKS.items():
        zips[key] = download_with_retry(itch, slug, work, "standard")

    # Unzip each pack into its own folder.
    src = {}
    for key, zpath in zips.items():
        folder = work / ("unzipped_" + key)
        if not folder.exists():
            with zipfile.ZipFile(zpath) as z:
                z.extractall(folder)
        src[key] = folder

    # Check the licence text that ships with the packs.
    lic = find_file(src["base"], "License_Standard.txt").read_text(encoding="utf-8", errors="ignore")
    if "CC0" not in lic:
        fail("the base character licence file does not mention CC0; stopping.")
    log("licence check: CC0 found in the base character pack.")

    male = find_file(src["base"], "Male.glb")
    female = find_file(src["base"], "Female.glb")
    ual1 = find_file(src["ual1"], "UAL1_Standard.glb")
    ual2 = find_file(src["ual2"], "UAL2_Standard.glb")

    # The rigs must match, or the clips will not bind to the bodies.
    jm, _ = read_glb(male)
    for label, path in (("female", female), ("UAL1", ual1), ("UAL2", ual2)):
        jx, _ = read_glb(path)
        if label in ("UAL1", "UAL2"):
            a = [jm["nodes"][i]["name"] for i in jm["skins"][0]["joints"]]
            b = [jx["nodes"][i]["name"] for i in jx["skins"][0]["joints"]]
            if a != b:
                fail(f"{label} skeleton does not match the male body skeleton; clips would not bind.")

    log("building hero-male.glb ...")
    optimise_body(male, out_dir / "hero-male.glb", work)
    log("building hero-female.glb ...")
    optimise_body(female, out_dir / "hero-female.glb", work)
    log("building hero-anims.glb ...")
    n_clips, anim_bytes = merge_animations([ual1, ual2], out_dir / "hero-anims.glb")

    # Report and sanity-check the results.
    total = 0
    for name in ("hero-male.glb", "hero-female.glb", "hero-anims.glb"):
        p = out_dir / name
        if not p.exists() or p.stat().st_size < 50_000:
            fail(f"{p} is missing or too small.")
        j, _ = read_glb(p)
        size = p.stat().st_size
        total += size
        extra = f"{len(j.get('animations', []))} clips" if j.get("animations") else f"{count_tris(j)} tris, {len(j.get('images', []))} textures"
        log(f"  {p}  {size} bytes  ({extra})")
    log(f"hero-anims.glb holds {n_clips} clips ({anim_bytes} bytes of keyframe data)")
    log(f"total: {total} bytes ({total / 1048576:.2f} MB)")
    if not args.work:
        shutil.rmtree(work, ignore_errors=True)


if __name__ == "__main__":
    main()
