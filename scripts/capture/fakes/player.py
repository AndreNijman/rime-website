#!/usr/bin/env python3
"""fakes/player.py COVER — a music player on the private session bus, playing a
made-up track, so the bar has something beside its clock. It makes no sound and
its position stands still, so no frame differs from the next because of it."""
import os, sys
import gi
gi.require_version("Gio", "2.0")
from gi.repository import Gio, GLib

V = GLib.Variant
COVER = "file://" + os.path.abspath(sys.argv[1])
ROOT = {"Identity": V("s", "Music"), "CanQuit": V("b", False), "CanRaise": V("b", False), "HasTrackList": V("b", False),
        "DesktopEntry": V("s", ""), "SupportedUriSchemes": V("as", []), "SupportedMimeTypes": V("as", [])}
PLAYER = {"PlaybackStatus": V("s", "Playing"), "LoopStatus": V("s", "None"), "Rate": V("d", 1.0), "Shuffle": V("b", False),
          "Metadata": V("a{sv}", {"mpris:trackid": V("o", "/org/rime/track/1"), "mpris:length": V("x", 214_000_000),
                                  "mpris:artUrl": V("s", COVER), "xesam:title": V("s", "Streetlight"),
                                  "xesam:artist": V("as", ["Night Drive"]), "xesam:album": V("s", "Streetlight")}),
          "Volume": V("d", 1.0), "Position": V("x", 83_000_000), "MinimumRate": V("d", 1.0), "MaximumRate": V("d", 1.0),
          **{k: V("b", True) for k in ("CanGoNext", "CanGoPrevious", "CanPlay", "CanPause", "CanSeek", "CanControl")}}
IFACES = {"org.mpris.MediaPlayer2": ROOT, "org.mpris.MediaPlayer2.Player": PLAYER}
METHODS = {"org.mpris.MediaPlayer2": ("Raise", "Quit"),
           "org.mpris.MediaPlayer2.Player": ("Next", "Previous", "Pause", "PlayPause", "Stop", "Play")}
xml = "<node>" + "".join(
    f'<interface name="{i}">' + "".join(f'<method name="{m}"/>' for m in METHODS[i])
    + "".join(f'<property name="{k}" type="{v.get_type_string()}" access="read"/>' for k, v in p.items()) + "</interface>"
    for i, p in IFACES.items()) + "</node>"


def on_bus(conn, _name):
    for i in Gio.DBusNodeInfo.new_for_xml(xml).interfaces:
        conn.register_object("/org/mpris/MediaPlayer2", i, lambda *a: a[6].return_value(None),
                             lambda _c, _s, _p, iface, prop: IFACES[iface][prop], None)


Gio.bus_own_name(Gio.BusType.SESSION, "org.mpris.MediaPlayer2.music", Gio.BusNameOwnerFlags.NONE, on_bus, None, None)
GLib.MainLoop().run()
