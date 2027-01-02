#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
#  record.sh OUT VARIANT SCENE SCHEME PALETTE WALLPAPER SETTINGS TAKE...
#
#  One variant (a wallpaper and its palette, dark or light) of the real Rime
#  Shell, recorded as TAKES: each is one continuous master of the desktop going
#  through a few states, so the clips cut.py makes from it end exactly where the
#  next begins.
#
#  Every take restarts the shell, so every take's clock reads 09:41 and the
#  Dashboard (whose clock card shows seconds) is always entered and left at the
#  same moment. Requests are made mid-second so a ticking second is never
#  mistaken for motion.
#
#  The shell runs at its default settings but in dilated time: clockshift.so
#  makes every clock it reads run CAP_SPEED times slower, so it draws each
#  transition over that many times as many frames, and cut.py plays the
#  recording back that much faster. Springs, Qt animations, timers and the
#  seconds the Dashboard draws all come out at real speed. 3.125 is enough on a
#  GPU; drawn by the processor alone (no GPU in the machine), use 10 or more.
#  Qt's animation driver is the time-based one (QSG_USE_SIMPLE_ANIMATION_DRIVER):
#  the default steps a fixed 16.67 ms per frame, which is only right on a desk
#  drawing every vsync.
# ─────────────────────────────────────────────────────────────────────────────
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
out="$1" variant="$2" scene="$3" scheme="$4" palette="$5" wall="$6" settings="$7"; shift 7
takes=("$@")
mkdir -p "$out"; out="$(cd "$out" && pwd)"
# shellcheck source=session.sh
. "$here/session.sh"

speed="${CAP_SPEED:-3.125}"
export CAP_DILATE="$speed" CAP_QT_ENV="QSG_USE_SIMPLE_ANIMATION_DRIVER=1"

# The timetable (seconds on the shell's clock): a state is left 1.5 s after it
# was asked for, well after its transition has settled.
A=6.5 B=8.0 C=9.5 D=11.0

events=""; last_at=0
ev() {   # ev AT FROM TO IPC...
    local at="$1" from="$2" to="$3"; shift 3
    cap_at "$at"; last_at="$at"
    local t; t="$(date +%s%N)"
    cap_ipc "$@"
    events="$events{\"t_ns\":$t,\"from\":\"$from\",\"to\":\"$to\"},"
}

take() {
    local name="$1" dir="$out/$variant/$1"
    mkdir -p "$dir"
    cap_begin || return 1
    cap_seed "$palette" "$wall" "$settings" "$scheme"
    cap_shell_start || return 1
    local ambient=false
    # Open and close what the take shows once, unrecorded: a panel's first
    # opening also builds it (and asks for the agents, or the picture of what is
    # playing), and the recorded one is the one a person sees every day after.
    case "$name" in
        dash)   cap_at 2.2; cap_ipc dashboard-home toggle; cap_at 3.7; cap_ipc dashboard-home toggle ;;
        agents) cap_at 2.2; cap_ipc dashboard-agents toggle; cap_at 3.7; cap_ipc dashboard-agents toggle
                # A working session's badge breathes for as long as it works, so
                # cut.py must not take it for a transition (take.json "ambient").
                ambient=true ;;
        *)      cap_at 2.0; cap_ipc quick-toggle toggle; cap_at 2.7; cap_ipc wifi-toggle toggle
                cap_at 3.4; cap_ipc notification-toggle toggle; cap_at 4.1; cap_ipc notification-toggle toggle ;;
    esac
    cap_at 5.5
    cap_grab "$dir/before.png"
    local rec_t0; rec_t0="$(date +%s%N)"
    cap_record_start "$dir/master.mkv"
    events=""
    case "$name" in
        # the clock's plate, grown into the Dashboard and back
        dash)        ev $A rest dashboard dashboard-home toggle
                     ev $B dashboard rest dashboard-home toggle ;;
        # quick settings -> Wi-Fi -> notifications: one body, pouring from icon to icon
        right)       ev $A rest quick quick-toggle toggle
                     ev $B quick network wifi-toggle toggle
                     ev $C network notifications notification-toggle toggle
                     ev $D notifications rest notification-toggle toggle ;;
        network)     ev $A rest network wifi-toggle toggle
                     ev $B network rest wifi-toggle toggle ;;
        back)        ev $A rest notifications notification-toggle toggle
                     ev $B notifications quick quick-toggle toggle
                     ev $C quick rest quick-toggle toggle ;;
        # the Dashboard's Agents tab (needs "agentsEnabled":true in SETTINGS)
        agents)      ev $A rest agents dashboard-agents toggle
                     ev $B agents rest dashboard-agents toggle ;;
        *) echo "unknown take $name"; return 1 ;;
    esac
    cap_at "$(python3 -c "print($last_at + 1.6)")"
    cap_record_stop
    cp "$CAP_LOG" "$dir/shell.log"
    local errs; errs="$(grep -E 'TypeError|ReferenceError|is not a type' "$CAP_LOG" | head -5)"
    [ -n "$errs" ] && { echo "shell errors in $variant/$name:"; echo "$errs"; }
    printf '{"variant":"%s","take":"%s","scene":"%s","scheme":"%s","reduced":false,"speed":%s,"shell":"%s","rec_t0_ns":%s,"ambient":%s,"events":[%s]}\n' \
        "$variant" "$name" "$scene" "$scheme" "$speed" "$(cat "$SHELL_ROOT/.rime-shell-commit" 2>/dev/null || echo unknown)" \
        "$rec_t0" "$ambient" "${events%,}" > "$dir/take.json"
    cap_end
    echo "recorded $variant/$name"
}

trap 'cap_end' EXIT INT TERM
for t in "${takes[@]}"; do take "$t" || { echo "FAIL: take $t"; exit 1; }; done
