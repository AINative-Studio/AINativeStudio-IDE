#!/usr/bin/env bash
# Static checks for the Flatpak packaging files (Refs #109).
# Needs python3 + PyYAML, desktop-file-validate and appstreamcli.
set -euo pipefail
cd "$(dirname "$0")"
APP_ID=com.ainativestudio.code

python3 - "$APP_ID" <<'PY'
import os, sys, yaml
app_id = sys.argv[1]
m = yaml.safe_load(open(f"{app_id}.yml"))
assert m["app-id"] == app_id, m["app-id"]
assert m["runtime-version"] not in ("22.08", "23.08"), "runtime is end-of-life on Flathub"
mod = m["modules"][0]
archives = [s for s in mod["sources"] if s["type"] == "archive"]
assert len(archives) == 1 and len(archives[0]["sha256"]) == 64, "need one pinned release archive"
for s in mod["sources"]:
    if s["type"] == "file":
        assert os.path.exists(s["path"]), f"missing source file {s['path']}"
cmds = "\n".join(mod["build-commands"])
# The binary uses RPATH=$ORIGIN: it must be symlinked, never copied (see #109).
assert "ln -s /app/ainative-studio/" in cmds and "install -Dm755 /app/ainative-studio/" not in cmds
for needle in (f"share/applications/{app_id}.desktop", f"share/metainfo/{app_id}.metainfo.xml",
               f"apps/{app_id}.png"):
    assert needle in cmds, f"build-commands missing {needle}"
print("manifest OK")
PY
desktop-file-validate ainative-studio.desktop
grep -q "^Icon=$APP_ID$" ainative-studio.desktop
appstreamcli validate --no-net "$APP_ID.metainfo.xml"
echo "All Flatpak packaging checks passed."
