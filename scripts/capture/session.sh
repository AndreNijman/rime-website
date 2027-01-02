# shellcheck shell=bash
# ─────────────────────────────────────────────────────────────────────────────
#  session.sh — the real Rime Shell, running where nobody can see it, for the
#  website's recordings. Source it; do not execute it.
#
#  The shell under capture is rime-shell's own shell.qml at a pinned revision
#  (an export of that commit, SHELL_ROOT), started exactly as a login starts it,
#  in a private headless labwc (the Rime Floating session's compositor). Nothing
#  appears on the desk: the sandbox is rime-shell's tests/lib/headless.sh
#  (private HOME, XDG_RUNTIME_DIR and session bus, stubbed system tools), and
#  only the one output that exists inside it is recorded.
#
#  What is real: the shell's code, fonts (read-only, as the harness borrows
#  them), a fresh install's settings, and the palette matugen makes from the
#  wallpaper shown.
#  What is canned: agent sessions (fakes/rime + agents.json: the Shell asks the
#  `rime` command for them), Wi-Fi (rime-shell's fake-nmcli), Bluetooth, NetworkManager
#  and UPower on a private system bus (fakes/system-bus.py, so neither this
#  machine's networks, signal nor battery is recorded), notifications
#  (sent on the private bus), the music player (fakes/player.py), sound,
#  brightness, uptime and the account name
#  (fakes/), and the clock, which clockshift.so starts at
#  09:41 on 2 January 2027 in every session so no clip shows a different
#  minute from the next (and dilates, see record.sh).
#
#    SHELL_ROOT   the rime-shell export to run (required)
#    CAP_MODE     output mode, default 3840x2400@60 (1920x1200 at 2x)
#    CAP_SCALE    output scale, default 2
# ─────────────────────────────────────────────────────────────────────────────

CAP_HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
: "${SHELL_ROOT:?SHELL_ROOT must name a rime-shell export}"; export SHELL_ROOT
CAP_MODE="${CAP_MODE:-3840x2400@60}"
CAP_SCALE="${CAP_SCALE:-2}"
CAP_EPOCH="${CAP_EPOCH:-$(TZ=Australia/Perth date -d '2027-01-02 09:41:00' +%s)}"
CAP_SHIM="${CAP_SHIM:-$CAP_HERE/.build/clockshift.so}"

# shellcheck source=/dev/null
. "$SHELL_ROOT/tests/lib/headless.sh"

cap_lw_pid=""; cap_pw_pid=""; cap_wp_pid=""; cap_player_pid=""; cap_bg_pid=""; cap_qs_pid=""; cap_rec_pid=""; cap_sysbus_pid=""; cap_sysfake_pid=""
CAP_OUTPUT=""

cap_build_shim() {
    [ -f "$CAP_SHIM" ] && [ "$CAP_SHIM" -nt "$CAP_HERE/clockshift.c" ] && return 0
    mkdir -p "$(dirname "$CAP_SHIM")"
    gcc -O2 -shared -fPIC -o "$CAP_SHIM" "$CAP_HERE/clockshift.c" -ldl
}

# cap_begin — the sandbox, labwc and one output at CAP_MODE.
cap_begin() {
    headless_require quickshell grim labwc wlr-randr swaybg wf-recorder
    cap_build_shim || { echo "FAIL: could not build clockshift.so"; return 1; }
    headless_begin
    unset HYPRLAND_INSTANCE_SIGNATURE
    headless_unstub wlr-randr
    local f
    for f in nmcli bluetoothctl brightnessctl uptime rime; do ln -sf "$CAP_HERE/fakes/$f" "$HEADLESS_W/bin/$f"; done
    # The Agent Center's sessions and requests (fakes/rime reads them); the
    # guide's first-run card is dismissed, as it is after anyone's first look.
    export CAP_AGENTS="${CAP_AGENTS:-$CAP_HERE/fakes/agents.json}"
    # AgentService looks for rime-agentd's own directory before it asks `rime`.
    mkdir -p "$XDG_RUNTIME_DIR/rime-agentd"
    mkdir -p "$XDG_STATE_HOME/rime-shell"
    printf '{"onboardingDismissed":true}' > "$XDG_STATE_HOME/rime-shell/agent-help.json"
    local n
    for n in nmtui blueman-manager rfkill sing-box; do ln -sf "$HEADLESS_W/bin/_stub" "$HEADLESS_W/bin/$n"; done

    # A private SYSTEM bus for the shell, with NetworkManager and UPower on it
    # (fakes/system-bus.py): the bar reads Wi-Fi strength and the battery from
    # there, and must show the canned ones, not this machine's.
    local sysbus
    sysbus="$(dbus-daemon ${CAP_DBUS_CONFIG:---session} --address="unix:path=$HEADLESS_RUNTIME/system_bus" --fork --nopidfile \
                --print-address=1 --print-pid=1 2>/dev/null)"
    [ -n "$sysbus" ] || { echo "FAIL: no private system bus"; return 1; }
    CAP_SYSTEM_BUS="$(printf '%s\n' "$sysbus" | sed -n 1p)"; cap_sysbus_pid="$(printf '%s\n' "$sysbus" | sed -n 2p)"
    DBUS_SYSTEM_BUS_ADDRESS="$CAP_SYSTEM_BUS" python3 "$CAP_HERE/fakes/system-bus.py" "$CAP_HERE/fakes/dbus" \
        > "$HEADLESS_W/system-bus.log" 2>&1 &
    cap_sysfake_pid=$!
    for _ in $(seq 1 50); do grep -q "up" "$HEADLESS_W/system-bus.log" 2>/dev/null && break; sleep 0.1; done
    grep -q "up" "$HEADLESS_W/system-bus.log" || { echo "FAIL: fake system services"; cat "$HEADLESS_W/system-bus.log"; return 1; }

    # Rime Floating's compositor (labwc), on a headless output of its own, with
    # the shell's test config: one desktop, so the bar shows just "1".
    mkdir -p "$HEADLESS_W/cfg/labwc"
    printf '<?xml version="1.0"?>\n<labwc_config><core><gap>0</gap></core><desktops number="1"><popupTime>0</popupTime><names><name>1</name></names></desktops></labwc_config>\n' \
        > "$HEADLESS_W/cfg/labwc/rc.xml"
    local before
    before="$(headless_sockets)"
    WLR_BACKENDS=headless WLR_LIBINPUT_NO_DEVICES=1 WLR_RENDERER="${CAP_RENDERER:-pixman}" XDG_CONFIG_HOME="$HEADLESS_W/cfg" \
        XDG_CURRENT_DESKTOP=labwc:wlroots labwc > "$HEADLESS_W/labwc.log" 2>&1 &
    cap_lw_pid=$!
    WAYLAND_DISPLAY="$(headless_wait_socket "$before")"
    [ -n "$WAYLAND_DISPLAY" ] || { echo "FAIL: labwc did not come up"; return 1; }
    export WAYLAND_DISPLAY XDG_CURRENT_DESKTOP=labwc:wlroots
    CAP_OUTPUT="$(wlr-randr | head -1 | cut -d' ' -f1)"
    wlr-randr --output "$CAP_OUTPUT" --custom-mode "$CAP_MODE" --scale "$CAP_SCALE" || return 1

    # Sound: a private PipeWire with one silent speaker, so the volume is a
    # number and nothing reaches this machine's own.
    if command -v pipewire >/dev/null && command -v wireplumber >/dev/null; then
        mkdir -p "$HEADLESS_W/cfg/pipewire/pipewire.conf.d"
        printf '%s\n' 'context.objects = [ { factory = adapter args = { factory.name = support.null-audio-sink node.name = speakers node.description = "Speakers" media.class = Audio/Sink audio.position = [ FL FR ] monitor.channel-volumes = true } } ]' \
            > "$HEADLESS_W/cfg/pipewire/pipewire.conf.d/speakers.conf"
        XDG_CONFIG_HOME="$HEADLESS_W/cfg" pipewire > "$HEADLESS_W/pipewire.log" 2>&1 & cap_pw_pid=$!
        sleep 0.5
        XDG_CONFIG_HOME="$HEADLESS_W/cfg" wireplumber > "$HEADLESS_W/wireplumber.log" 2>&1 & cap_wp_pid=$!
        sleep 1
        rm -f "$HEADLESS_W/bin/wpctl"
        wpctl set-volume @DEFAULT_AUDIO_SINK@ 0.45 2>/dev/null || echo "capture: no volume"
    fi
    # Music: a player on the private session bus (fakes/player.py), with a
    # made-up title. Beside the clock, its plate shows the bar's slanted cut.
    python3 "$CAP_HERE/fakes/player.py" "$CAP_HERE/fakes/cover.jpg" > "$HEADLESS_W/player.log" 2>&1 &
    cap_player_pid=$!
}

# cap_seed PALETTE_JSON WALLPAPER [settings-json-fragment] [dark|light]
cap_seed() {
    CAP_WALL="$2"
    local palette="$1" wall="$2" extra="${3:-}" mode="${4:-dark}"
    local ud="$HOME/.config/rime-shell/src/user_data"
    mkdir -p "$ud" "$HOME/.cache/rime-shell"
    cp "$palette" "$HOME/.cache/rime-shell/colors.json"
    printf '{"currentWall":"%s","wallpaperDir":"~/Pictures/Wallpapers","scheme":"content","mode":"%s"}' "$wall" "$mode" > "$ud/wallpaper.json"
    printf '{%s}' "$extra" > "$ud/settings.json"
    # What the wallpaper service writes when it applies a wallpaper (the
    # profile card and the Appearance page show it).
    cp "$wall" "$HOME/.curr_wall_static.jpg"
    [ -n "$cap_bg_pid" ] && kill "$cap_bg_pid" 2>/dev/null
    swaybg -o "$CAP_OUTPUT" -m fill -i "$wall" >/dev/null 2>&1 &
    cap_bg_pid=$!
}

cap_shell_start() {
    CAP_LOG="$HEADLESS_W/shell.log"
    CAP_SHELL_T0="$(date +%s%N)"   # the shim's clock reads CAP_EPOCH at about this instant
    # shellcheck disable=SC2086  # CAP_QT_ENV is a list of NAME=value words
    env USER=rime DBUS_SYSTEM_BUS_ADDRESS="$CAP_SYSTEM_BUS" LD_PRELOAD="$CAP_SHIM" CLOCKSHIFT_EPOCH="$CAP_EPOCH" CLOCKSHIFT_DILATE="${CAP_DILATE:-1}" ${CAP_QT_ENV:-} \
        TZ=Australia/Perth LANG=C.UTF-8 LC_ALL=C.UTF-8 quickshell -p "$SHELL_ROOT/shell.qml" > "$CAP_LOG" 2>&1 &
    cap_qs_pid=$!
    if [ "${CAP_SEED_NOTIFICATIONS:-1}" = 1 ]; then
        # The notification service lists, but does not toast, what arrives in
        # its first 500 ms; the notifications are sent the moment its
        # name appears on the bus, so no toast is ever on screen.
        for _ in $(seq 1 500); do
            gdbus call --session --dest org.freedesktop.DBus --object-path /org/freedesktop/DBus \
                --method org.freedesktop.DBus.NameHasOwner org.freedesktop.Notifications 2>/dev/null | grep -q true && break
            sleep 0.02
        done
        cap_notifications
    fi
    for _ in $(seq 1 160); do grep -q "Configuration Loaded" "$CAP_LOG" 2>/dev/null && break; sleep 0.25; done
    grep -q "Configuration Loaded" "$CAP_LOG" || { echo "FAIL: shell did not load"; tail -30 "$CAP_LOG"; return 1; }
    sleep 2.0
    sleep 1.0    # boot-grace timers, first paint, lazy singletons
}

cap_shell_stop() {
    [ -n "$cap_qs_pid" ] && { kill "$cap_qs_pid" 2>/dev/null; wait "$cap_qs_pid" 2>/dev/null; }
    cap_qs_pid=""
}

cap_ipc() { quickshell -p "$SHELL_ROOT/shell.qml" ipc call "$@" >/dev/null 2>&1; }

cap_grab() { grim -l 0 -o "$CAP_OUTPUT" "$1"; }

# cap_at SECONDS — wait until the shell's own clock reads 09:41:SECONDS.
cap_at() {
    local target=$(( CAP_SHELL_T0 + $(python3 -c "print(int(${1} * ${CAP_DILATE:-1} * 1e9))") )) now
    now="$(date +%s%N)"
    [ "$now" -lt "$target" ] && sleep "$(python3 -c "print(($target - $now) / 1e9)")"
    return 0
}

# cap_notify SUMMARY BODY — a notification on the private bus. Its toast
# shows for five seconds; send them before a take, never during one.
cap_notify() {
    gdbus call --session --dest org.freedesktop.Notifications --object-path /org/freedesktop/Notifications \
        --method org.freedesktop.Notifications.Notify "${3:-Rime}" 0 "${4:-}" "$1" "$2" "[]" "{}" 0 >/dev/null 2>&1
}

# The same two in every take, so the bell and the centre look the same in
# every clip.
cap_notifications() {
    cap_notify "Build finished" "rime-os built and signed in 41 minutes." "Terminal" "utilities-terminal"
    cap_notify "Design review in 10 minutes" "The new bar and its panels." "Calendar" "x-office-calendar"
}

# cap_record_start FILE — lossless master of the output, timestamps kept.
cap_record_start() {
    wf-recorder -y -o "$CAP_OUTPUT" -f "$1" -c libx264rgb -p preset=ultrafast -p crf=0 \
        > "$HEADLESS_W/rec.log" 2>&1 &
    cap_rec_pid=$!
    sleep 1.0
}
cap_record_stop() {
    # wf-recorder ends at the next frame it is given, and a desktop at rest
    # draws none: the same wallpaper, mapped once more, is one.
    [ -n "$cap_rec_pid" ] && {
        kill -INT "$cap_rec_pid" 2>/dev/null
        swaybg -o "$CAP_OUTPUT" -m fill -i "$CAP_WALL" >/dev/null 2>&1 & local poke=$!
        wait "$cap_rec_pid" 2>/dev/null; kill "$poke" 2>/dev/null
    }
    cap_rec_pid=""
}

cap_end() {
    cap_record_stop
    cap_shell_stop
    [ -n "$cap_bg_pid" ] && kill "$cap_bg_pid" 2>/dev/null
    local p
    for p in "$cap_player_pid" "$cap_wp_pid" "$cap_pw_pid"; do [ -n "$p" ] && kill "$p" 2>/dev/null; done
    sleep 0.5
    [ -n "$cap_lw_pid" ] && kill "$cap_lw_pid" 2>/dev/null
    sleep 0.3
    [ -n "$cap_sysfake_pid" ] && kill "$cap_sysfake_pid" 2>/dev/null
    [ -n "$cap_sysbus_pid" ] && kill "$cap_sysbus_pid" 2>/dev/null
    cap_bg_pid=""; cap_player_pid=""; cap_wp_pid=""; cap_pw_pid=""; cap_lw_pid=""; cap_sysfake_pid=""; cap_sysbus_pid=""
    [ -n "$HEADLESS_W" ] && headless_cleanup
    HEADLESS_W=""; HEADLESS_COMP_PID=""; HEADLESS_BUS_PID=""
    return 0
}
