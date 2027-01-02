#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
#  capture-all.sh WORK_DIR — every recording the website shows, from the real
#  Rime Shell at the revision in SHELL_ROOT (an export of rime-shell).
#
#  The default scene (the wallpaper a fresh install starts with) and the city
#  photo, each dark and light, as four takes: the Dashboard (dash); the panels
#  on the right, one turning into the next (right); Wi-Fi (network); and the
#  ways back (back). The Dashboard with agent features switched on is its own
#  scene, rime-agents, because agents are off on a fresh install. Takes already
#  recorded are kept. Then cut.py makes the clips; build-stage.mjs publishes them.
# ─────────────────────────────────────────────────────────────────────────────
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
work="${1:?usage: capture-all.sh WORK_DIR}"
: "${SHELL_ROOT:?SHELL_ROOT must name a rime-shell export}"
walls="$here/../../assets/wallpapers"
mkdir -p "$work"
python3 "$here/palettes.py" "$work/palettes" >/dev/null

run() {   # run SCENE PALETTE_SCENE MODE SETTINGS TAKE...
    local scene="$1" look="$2" mode="$3" settings="$4"; shift 4
    local t todo=()
    for t in "$@"; do [ -f "$work/takes/$scene-$mode/$t/take.json" ] || todo+=("$t"); done
    [ "${#todo[@]}" -eq 0 ] && return 0
    "$here/record.sh" "$work/takes" "$scene-$mode" "$scene" "$mode" "$work/palettes/$look-$mode.json" \
        "$walls/$look.jpg" "$settings" "${todo[@]}"
}

for mode in dark light; do
    run rime-bird rime-bird "$mode" "" dash right network back || exit 1
    run rime-agents rime-bird "$mode" '"agentsEnabled":true' agents || exit 1
    run rime-city rime-city "$mode" "" dash right network back || exit 1
done

for take in "$work"/takes/*/*/; do
    python3 "$here/cut.py" "$take" "$work/clips" 2>&1 | grep -v "^Svt" || exit 1
done
echo "capture-all: done"
