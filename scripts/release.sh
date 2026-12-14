#!/usr/bin/env bash
# Stages a release. The site's own server serves it (make deploy-firmware
# copies it there); GitHub keeps the source of truth: the firmware goes onto
# the local `firmware` branch, the apps, the firmware source and the
# license become GitHub Release assets (the site links them as mirrors).
# Nothing leaves this computer: the script prints the commands to publish.
#
#   scripts/release.sh            (or: make release)
#
# Settings (environment):
#   GITHUB_REPO      owner/name of the public site repo   (trifonovtema/ratspeak-site)
#   TAG              release tag                           (v<today>, e.g. v2026.12.13)
#   RATSPEAK_ROOT    folder holding rnode-urns, Ratspeak and dist   (..)
#   FIRMWARE_DIR     the firmware fork                     ($RATSPEAK_ROOT/rnode-urns)
#   FIRMWARE_ENV     PlatformIO env                        (heltec32v4pa_urns)
#   FIRMWARE_COMMIT  commit the binaries were built from   (HEAD, checked)
#   APP_DIR          the Ratspeak checkout the apps were built in ($RATSPEAK_ROOT/Ratspeak;
#                    a worktree of another branch works); version (fork/version.sh,
#                    e.g. 1.1.1-tema.1), commit, macOS bundle and LICENSE come from it
#   APP_COMMIT       Ratspeak commit the apps were built from, 7-40 lowercase hex
#                    (HEAD of APP_DIR; given, it is recorded as is: no branch,
#                    no check for local changes)
#   APK              Android package   ($RATSPEAK_ROOT/dist/Tema-Ratspeak-<1.1.1-tema.1>.apk,
#                                       else the debug APK)
#   MAC_APP          macOS app bundle  (dist/release/ of APP_DIR, else dist/debug/;
#                                       older checkouts: src-tauri/target/<profile>/bundle/macos/)
#   WORKTREE         checkout of the firmware branch       (release/firmware-worktree)
#
# Output:
#   release/out/<tag>/firmware/   bootloader, partitions, boot_app0, firmware, manifest.json
#   release/out/<tag>/assets/     APK, macOS zip, firmware source, Ratspeak license
#   release/out/<tag>/latest.json the index the site reads ({"manifest": "<tag>/manifest.json"})
#   release/out/<tag>/notes.md    release notes
#   release/out/LATEST            the tag (make dev and make deploy-firmware use it)
#   firmware branch               one commit: <tag>/ and latest.json
set -euo pipefail

ROOT=$(cd "$(dirname "$0")/.." && pwd)
RATSPEAK_ROOT=${RATSPEAK_ROOT:-$(cd "$ROOT/.." && pwd)}
GITHUB_REPO=${GITHUB_REPO:-trifonovtema/ratspeak-site}
TAG=${TAG:-v$(date +%Y.%m.%d)}
FIRMWARE_DIR=${FIRMWARE_DIR:-$RATSPEAK_ROOT/rnode-urns}
FIRMWARE_ENV=${FIRMWARE_ENV:-heltec32v4pa_urns}
APP_DIR=${APP_DIR:-$RATSPEAK_ROOT/Ratspeak}
WORKTREE=${WORKTREE:-$ROOT/release/firmware-worktree}
PIO_CORE=${PLATFORMIO_CORE_DIR:-$HOME/.platformio}
BOOT_APP0=$PIO_CORE/packages/framework-arduinoespressif32/tools/partitions/boot_app0.bin
BUILD=$FIRMWARE_DIR/.pio_build/$FIRMWARE_ENV

OUT=$ROOT/release/out/$TAG
DOWNLOAD_BASE=https://github.com/$GITHUB_REPO/releases/download/$TAG

die() { echo "release: $*" >&2; exit 1; }
note() { echo "release: $*"; }
sha256() { shasum -a 256 "$1" | cut -d' ' -f1; }
size() { stat -f %z "$1" 2>/dev/null || stat -c %s "$1"; }

[[ $TAG =~ ^v[0-9A-Za-z._-]+$ ]] || die "TAG must look like v2026.12.13 (got $TAG)"
[[ $GITHUB_REPO =~ ^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$ ]] || die "GITHUB_REPO must be owner/name"
command -v python3 >/dev/null || die "python3 is needed to write the manifest"
[[ -z ${APP_COMMIT:-} || $APP_COMMIT =~ ^[0-9a-f]{7,40}$ ]] \
  || die "APP_COMMIT must be a commit id, 7-40 lowercase hex digits (got $APP_COMMIT)"

# A tag is released once: the server caches /firmware/<tag>/ for good and
# refuses to overwrite it. Checked before anything is deleted or written,
# so a second run with the same TAG leaves the staged release as it was.
for ref in refs/heads/firmware refs/remotes/origin/firmware; do
  if git -C "$ROOT" cat-file -e "$ref:$TAG" 2>/dev/null; then
    die "$TAG is already on the firmware branch ($ref): pick another TAG"
  fi
done
[[ ! -e $WORKTREE/$TAG ]] || die "$WORKTREE/$TAG exists: $TAG was released already, pick another TAG"

missing=() # bash 3.2 (macOS): read only behind a length check

# --- Firmware -----------------------------------------------------------
for f in "$BUILD/bootloader.bin" "$BUILD/partitions.bin" "$BUILD/firmware.bin" "$BOOT_APP0"; do
  [[ -f $f ]] || die "missing $f: build the firmware first (make rs-build in $FIRMWARE_DIR)"
done
git -C "$FIRMWARE_DIR" rev-parse --git-dir >/dev/null 2>&1 || die "$FIRMWARE_DIR is not a git repo"

# The binaries carry no commit id, so the commit is checked instead: the
# GPL source offered must be the source these binaries came from.
#   - no uncommitted changes to tracked files;
#   - with FIRMWARE_COMMIT unset (HEAD): no commit after the build changed a
#     build input (anything but docs, agent skills and the rs- helper tools).
# Setting FIRMWARE_COMMIT yourself skips the second check: you vouch for it.
if [[ -n $(git -C "$FIRMWARE_DIR" status --porcelain --untracked-files=no) ]]; then
  die "$FIRMWARE_DIR has uncommitted changes: commit them and rebuild, so the source archive matches"
fi
if [[ -z ${FIRMWARE_COMMIT:-} ]]; then
  FIRMWARE_COMMIT=$(git -C "$FIRMWARE_DIR" rev-parse HEAD)
  built_at=$(date -r "$BUILD/firmware.bin" '+%Y-%m-%d %H:%M:%S')
  built_on=$(git -C "$FIRMWARE_DIR" rev-list -1 --before="$built_at" HEAD || true)
  [[ -n $built_on ]] || die "firmware.bin ($built_at) is older than every commit: rebuild it"
  changed=$(git -C "$FIRMWARE_DIR" diff --name-only "$built_on" HEAD -- . \
    ':(exclude)*.md' ':(exclude).claude/' ':(exclude)ratspeak/tools/' \
    ':(exclude)Documentation/' ':(exclude)*.gitignore')
  if [[ -n $changed ]]; then
    echo "release: commits after the firmware build ($built_at) changed build inputs:" >&2
    echo "$changed" | sed 's/^/  /' >&2
    die "rebuild the firmware at HEAD (make rs-build in $FIRMWARE_DIR), or set FIRMWARE_COMMIT=<sha> to the commit you built"
  fi
fi
FIRMWARE_COMMIT=$(git -C "$FIRMWARE_DIR" rev-parse --verify "$FIRMWARE_COMMIT^{commit}")
SHORT=${FIRMWARE_COMMIT:0:12}

# The SHA-256 the build appends to the app (as partition_hashes checks it).
APP_HASH=$(python3 - "$BUILD/firmware.bin" <<'PY'
import hashlib, sys
data = open(sys.argv[1], "rb").read()
print(data[-32:].hex() if hashlib.sha256(data[:-32]).digest() == data[-32:] else "")
PY
)
[[ -n $APP_HASH ]] || die "$BUILD/firmware.bin carries no valid hash: rebuild it"

config_at() { git -C "$FIRMWARE_DIR" show "$FIRMWARE_COMMIT:RNode_Firmware/Config.h"; }
MAJ=$(config_at | awk '/define MAJ_VERS/ {print $3; exit}')
MIN=$(config_at | awk '/define MIN_VERS/ {print $3; exit}')
[[ -n $MAJ && -n $MIN ]] || die "no MAJ_VERS/MIN_VERS in RNode_Firmware/Config.h"
# As CMD_FW_VERSION reads on the site and in rnodeconf: 1.86, 1.05.
FW_VERSION=$(printf '%d.%02d' $((MAJ)) $((MIN)))

# Our build (what CMD_FORK_VERSION answers), as the fork's fw_version.py
# makes it: FW_VERSION plus ratspeak/VERSION, both at FIRMWARE_COMMIT. The
# build writes it into firmware.bin, so finding it there also shows the
# binary was built with this ratspeak/VERSION.
FW_SUFFIX=$(git -C "$FIRMWARE_DIR" show "$FIRMWARE_COMMIT:ratspeak/VERSION" 2>/dev/null | tr -d '[:space:]')
[[ $FW_SUFFIX =~ ^tema\.[1-9][0-9]*$ ]] \
  || die "ratspeak/VERSION at $SHORT is '${FW_SUFFIX}', expected tema.N (firmware from before builds had a version?)"
FW_FORK_VERSION=$FW_VERSION-$FW_SUFFIX
python3 - "$BUILD/firmware.bin" "$FW_FORK_VERSION" <<'PY' \
  || die "firmware.bin does not carry $FW_FORK_VERSION: it was built with another ratspeak/VERSION; rebuild it (make rs-build in $FIRMWARE_DIR)"
import re, sys
data = open(sys.argv[1], "rb").read()
# Not followed by a digit: 1.86-tema.1 must not match inside 1.86-tema.12.
sys.exit(0 if re.search(re.escape(sys.argv[2].encode()) + rb"(?![0-9])", data) else 1)
PY

# The apps' versions, read before anything is deleted or written.
APP_VERSION=$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["version"])' \
  "$APP_DIR/src-tauri/tauri.conf.json" 2>/dev/null || echo "")
[[ -n $APP_VERSION ]] || die "cannot read the app version from $APP_DIR/src-tauri/tauri.conf.json"
# Our build of the apps, as Settings > About shows it: 1.1.1-tema.1.
[[ -f $APP_DIR/fork/version.sh ]] \
  || die "$APP_DIR/fork/version.sh is missing: point APP_DIR at a Ratspeak checkout with the fork's version (fork/VERSION)"
APP_FORK_VERSION=$(bash "$APP_DIR/fork/version.sh") || die "$APP_DIR/fork/version.sh failed"
[[ $APP_FORK_VERSION == "$APP_VERSION"-tema.* ]] \
  || die "fork/version.sh says $APP_FORK_VERSION, but tauri.conf.json has $APP_VERSION"

rm -rf "$OUT"
mkdir -p "$OUT/firmware" "$OUT/assets"
cp "$BUILD/bootloader.bin" "$BUILD/partitions.bin" "$BUILD/firmware.bin" "$OUT/firmware/"
cp "$BOOT_APP0" "$OUT/firmware/boot_app0.bin"

SOURCE=rnode-urns-$SHORT-source.tar.gz
git -C "$FIRMWARE_DIR" archive --format=tar.gz --prefix="rnode-urns-$SHORT/" \
  -o "$OUT/assets/$SOURCE" "$FIRMWARE_COMMIT"
note "firmware $FW_FORK_VERSION from rnode-urns $SHORT; source archive $SOURCE"

# --- Apps ---------------------------------------------------------------

# The binaries carry no commit id: record the checkout they were built in.
# Uncommitted changes are noted (in the manifest and the notes), not refused:
# the Ratspeak sources are not part of this release. A given APP_COMMIT is
# recorded as is: the checkout's branch and local changes say nothing about it.
APP_DIRTY=false
APP_BRANCH=
if [[ -z ${APP_COMMIT:-} ]]; then
  APP_COMMIT=$(git -C "$APP_DIR" rev-parse HEAD 2>/dev/null) \
    || die "$APP_DIR is not a git checkout: set APP_COMMIT=<sha> to the Ratspeak commit the apps were built from"
  if [[ -n $(git -C "$APP_DIR" status --porcelain --untracked-files=no) ]]; then
    APP_DIRTY=true
    echo "release: warning: $APP_DIR has uncommitted changes; recorded as $APP_COMMIT plus local changes" >&2
  fi
  APP_BRANCH=$(git -C "$APP_DIR" branch --show-current 2>/dev/null || true)
fi
APP_SHORT=${APP_COMMIT:0:12}
note "Ratspeak $APP_FORK_VERSION from $APP_DIR at $APP_SHORT${APP_BRANCH:+ ($APP_BRANCH)}$([[ $APP_DIRTY == true ]] && echo ', with uncommitted changes')"

APK_VARIANT=release
if [[ -z ${APK:-} ]]; then
  APK=$RATSPEAK_ROOT/dist/Tema-Ratspeak-$APP_FORK_VERSION.apk
  if [[ ! -f $APK ]]; then
    APK=$APP_DIR/src-tauri/gen/android/app/build/outputs/apk/universal/debug/app-universal-debug.apk
    APK_VARIANT=debug
  fi
fi
[[ $APK == *debug* ]] && APK_VARIANT=debug
APK_NAME=Tema-Ratspeak-$APP_FORK_VERSION.apk
[[ $APK_VARIANT == debug ]] && APK_NAME=Tema-Ratspeak-$APP_FORK_VERSION-debug.apk
if [[ -f $APK ]]; then
  cp "$APK" "$OUT/assets/$APK_NAME"
  note "Android: $APK ($APK_VARIANT)"
else
  missing+=("Android APK (looked for $APK)")
  APK_NAME=
fi

MAC_VARIANT=release
if [[ -z ${MAC_APP:-} ]]; then
  # fork/mac-build.sh leaves the app in dist/<profile>/ of the checkout (the
  # Cargo build folder may be shared by several checkouts); older checkouts
  # left it in src-tauri/target/<profile>/bundle/macos/.
  for MAC_APP in \
    "$APP_DIR/dist/release/Tema Ratspeak.app" \
    "$APP_DIR/src-tauri/target/release/bundle/macos/Tema Ratspeak.app" \
    "$APP_DIR/dist/debug/Tema Ratspeak.app" \
    "$APP_DIR/src-tauri/target/debug/bundle/macos/Tema Ratspeak.app"; do
    [[ -d $MAC_APP ]] && break
  done
fi
[[ $MAC_APP == */debug/* ]] && MAC_VARIANT=debug
MAC_NAME=Tema-Ratspeak-$APP_FORK_VERSION-macos.zip
[[ $MAC_VARIANT == debug ]] && MAC_NAME=Tema-Ratspeak-$APP_FORK_VERSION-macos-debug.zip
if [[ -d $MAC_APP ]] && command -v ditto >/dev/null; then
  # ditto keeps the bundle's symlinks, extended attributes and permissions.
  ditto -c -k --keepParent "$MAC_APP" "$OUT/assets/$MAC_NAME"
  note "macOS: $MAC_APP ($MAC_VARIANT)"
else
  missing+=("macOS app (looked for $MAC_APP; zipping needs macOS ditto)")
  MAC_NAME=
fi

# The Reticulum License asks for its notice in every copy of Ratspeak.
LICENSE_NAME=Ratspeak-LICENSE.txt
if [[ -f $APP_DIR/LICENSE ]]; then
  cp "$APP_DIR/LICENSE" "$OUT/assets/$LICENSE_NAME"
else
  missing+=("Ratspeak LICENSE (looked for $APP_DIR/LICENSE)")
  LICENSE_NAME=
fi

# --- Manifest -----------------------------------------------------------
# Firmware files are named relative to the manifest (/firmware/<tag>/ on the
# site). Downloads are served from /files/<tag>/ on the site, with the
# GitHub Release asset as a mirror (release downloads are slow in Russia).
python3 - "$OUT" "$TAG" "$DOWNLOAD_BASE" "$FIRMWARE_ENV" "$FW_VERSION" "$FW_FORK_VERSION" \
  "$FIRMWARE_COMMIT" "$APP_HASH" "$SOURCE" "$APP_VERSION" "$APP_FORK_VERSION" "$APK_NAME" \
  "$APK_VARIANT" "$MAC_NAME" "$MAC_VARIANT" "$LICENSE_NAME" "$APP_COMMIT" "$APP_DIRTY" <<'PY'
import datetime, hashlib, json, os, sys
(out, tag, base, env, fw_version, fw_fork_version, commit, app_hash, source, app_version,
 app_fork_version, apk, apk_variant, mac, mac_variant, license_name, app_commit,
 app_dirty) = sys.argv[1:]

def info(path, url, **extra):
    data = open(path, "rb").read()
    return {"name": os.path.basename(path), "url": url, "size": len(data),
            "sha256": hashlib.sha256(data).hexdigest(), **extra}

def asset(name, **extra):
    return info(os.path.join(out, "assets", name), f"/files/{tag}/{name}",
                mirror=f"{base}/{name}", **extra)

layout = [("bootloader", "bootloader.bin", "0x0"), ("partitions", "partitions.bin", "0x8000"),
          ("boot_app0", "boot_app0.bin", "0xe000"), ("app", "firmware.bin", "0x10000")]
files = [info(os.path.join(out, "firmware", name), name, role=role, offset=offset)
         for role, name, offset in layout]
# Upstream's version and ours; the Ratspeak commit the apps were built from
# ("dirty": local changes too).
built = {"version": app_version, "forkVersion": app_fork_version, "commit": app_commit,
         **({"dirty": True} if app_dirty == "true" else {})}
apps = []
if apk:
    apps.append(asset(apk, platform="android", variant=apk_variant, **built))
if mac:
    apps.append(asset(mac, platform="macos", variant=mac_variant, **built))
manifest = {
    "schema": 1,
    "version": tag,
    "date": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    # version: what CMD_FW_VERSION answers; forkVersion: what CMD_FORK_VERSION does.
    "firmware": {"env": env, "chip": "ESP32-S3", "version": fw_version,
                 "forkVersion": fw_fork_version, "commit": commit,
                 "baudRate": 921600, "appHash": app_hash, "files": files,
                 "source": asset(source)},
    "apps": apps,
    "notices": [asset(license_name)] if license_name else [],
}
with open(os.path.join(out, "firmware", "manifest.json"), "w") as f:
    json.dump(manifest, f, indent=2)
    f.write("\n")
PY

{
  echo "Unofficial build based on Reticulum, Ratspeak and URNS; not made or endorsed by those projects."
  echo
  echo "- Firmware $FW_FORK_VERSION for Heltec WiFi LoRa 32 V4 (\`$FIRMWARE_ENV\`), built from rnode-urns \`$SHORT\`. Flash it from the site. The complete source of this build is \`$SOURCE\` (GNU GPL v3)."
  if [[ -n $APK_NAME || -n $MAC_NAME ]]; then
    echo "- The apps are built from Ratspeak \`$APP_SHORT\`${APP_BRANCH:+ (branch \`$APP_BRANCH\`)}$([[ $APP_DIRTY == true ]] && echo ' with uncommitted changes')."
  fi
  [[ -n $APK_NAME ]] && echo "- Ratspeak $APP_FORK_VERSION for Android: \`$APK_NAME\` ($APK_VARIANT build)."
  [[ -n $MAC_NAME ]] && echo "- Ratspeak $APP_FORK_VERSION for macOS (Apple silicon, not signed by Apple): \`$MAC_NAME\` ($MAC_VARIANT build)."
  [[ -n $LICENSE_NAME ]] && echo "- Ratspeak is distributed under the Reticulum License: see \`$LICENSE_NAME\`."
  true
} >"$OUT/notes.md"
# The index the site reads; the manifest path is relative to it.
python3 - "$OUT/latest.json" "$TAG" <<'PY'
import json, sys
path, tag = sys.argv[1:]
with open(path, "w") as f:
    json.dump({"schema": 1, "version": tag, "manifest": f"{tag}/manifest.json"}, f, indent=2)
    f.write("\n")
PY
echo "$TAG" >"$ROOT/release/out/LATEST"
note "staged in ${OUT#"$ROOT"/}"

# --- firmware branch ----------------------------------------------------
git_wt() { git -C "$WORKTREE" -c core.hooksPath=/dev/null "$@"; }
if [[ ! -d $WORKTREE ]]; then
  if git -C "$ROOT" show-ref --verify --quiet refs/heads/firmware; then
    git -C "$ROOT" worktree add --quiet "$WORKTREE" firmware
  elif git -C "$ROOT" show-ref --verify --quiet refs/remotes/origin/firmware; then
    git -C "$ROOT" worktree add --quiet -b firmware "$WORKTREE" origin/firmware
  else
    # Orphan: the branch shares no history (and no site code) with main.
    git -C "$ROOT" worktree add --quiet --detach "$WORKTREE"
    git_wt switch --quiet --orphan firmware
    cat >"$WORKTREE/README.md" <<'EOF'
# firmware

Every firmware release of the Ratspeak LoRa site's web flasher: the
record the site's server copy is made from.

- `<tag>/` one release: bootloader.bin, partitions.bin, boot_app0.bin,
  firmware.bin and manifest.json (sizes, SHA-256, flash offsets; the
  downloads it names live on the site under /files/<tag>/ and as GitHub
  Release assets).
- `latest.json` the newest release, as the site serves it at
  /firmware/latest.json.

Written by `scripts/release.sh` on main. Never merge this branch.
EOF
    git_wt add README.md
    git_wt commit --quiet -m "firmware: start the branch the web flasher reads"
  fi
fi
[[ $(git_wt branch --show-current) == firmware ]] || die "$WORKTREE is not on the firmware branch"
[[ -z $(git_wt status --porcelain) ]] || die "$WORKTREE has uncommitted changes"
[[ ! -e $WORKTREE/$TAG ]] || die "$TAG is already on the firmware branch: pick another TAG" # checked above too

mkdir "$WORKTREE/$TAG"
cp "$OUT/firmware/"* "$WORKTREE/$TAG/"
cp "$OUT/latest.json" "$WORKTREE/latest.json"
git_wt add "$TAG" latest.json
git_wt commit --quiet -m "firmware: add $TAG (rnode-urns $SHORT, firmware $FW_FORK_VERSION) as the latest release"
note "firmware branch: $(git_wt log --oneline -1)"

# --- What to run --------------------------------------------------------
assets=()
for name in "$APK_NAME" "$MAC_NAME" "$SOURCE" "$LICENSE_NAME"; do
  [[ -n $name ]] && assets+=("release/out/$TAG/assets/$name")
done
echo
if [[ ${#missing[@]} -gt 0 ]]; then
  echo "Not staged (the release goes out without them):"
  printf '  - %s\n' "${missing[@]}"
  echo
fi
echo "Nothing was uploaded. Check the files, then from $ROOT:"
echo
echo "  # 1. the site's own copy (what the flasher and the download buttons use)"
echo "  make deploy-firmware"
echo
echo "  # 2. GitHub, the source of truth and the download mirror"
printf '  gh release create %q --repo %q --title %q --notes-file %q' \
  "$TAG" "$GITHUB_REPO" "Ratspeak LoRa $TAG" "release/out/$TAG/notes.md"
printf ' \\\n      %q' "${assets[@]}"
echo
echo "  git push origin firmware"
