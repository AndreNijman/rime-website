---
title: "Privacy on Rime"
description: "Every network contact a stock Rime install makes without being asked, how to turn each off, and what stays on the machine."
section: "Reference"
order: 40
sources:
  - "https://github.com/AndreNijman/rime-os/blob/75e674950/files/system/units/rime-remoted.service"
  - "https://github.com/AndreNijman/rime-os/blob/75e674950/docs/remote.md"
  - "https://github.com/AndreNijman/rime-os/blob/75e674950/relay/wrangler.jsonc"
  - "https://github.com/AndreNijman/rime-os/blob/75e674950/files/system/NetworkManager/21-rime-connectivity.conf"
  - "https://github.com/AndreNijman/rime-os/blob/75e674950/files/system/units/10-rime-countme-nonfatal.conf"
  - "https://github.com/AndreNijman/rime-os/blob/75e674950/files/system/units/rime-update-check.timer"
  - "https://github.com/AndreNijman/rime-os/blob/75e674950/docs/update-channels.md"
  - "https://github.com/AndreNijman/rime-os/blob/75e674950/rimed/rime/src/qualify.rs"
  - "https://github.com/AndreNijman/rime-os/blob/75e674950/Containerfile.core"
  - "https://github.com/AndreNijman/rime-os/blob/75e674950/docs/nixos/fedora-defaults.md"
  - "https://github.com/AndreNijman/rime-shell/blob/01ce5aae/src/services/ReleaseNotesService.qml"
verified: "rime-os@75e674950"
---

## The short version

Rime runs no telemetry service. It collects no usage data, sends no crash
reports and never updates the OS on its own. It does run one service, the relay for Rime
Remote, and a stock install connects to it. A few other contacts are on by
default. Each is listed below with how to
turn it off.

## Contacts made without you asking

| What | Who receives it | When | Turn it off |
|---|---|---|---|
| Rime Remote relay | Rime's relay on Cloudflare | always, per account | `systemctl --user mask --now rime-remoted.service` |
| Update check | GitHub's container registry | 2 minutes after start, then every 6 hours | mask its timer |
| Release notes | rimeos.com | when an update did not bring its own | no setting yet |
| Connectivity check | Fedora | every 5 minutes while online | a NetworkManager setting |
| Count Me (image-based edition only) | Fedora's mirrors | weekly | mask Fedora's timer |
| Flathub setup | Flathub | once, at first boot | runs once |
| Clock | a public time server pool | while online | your system's time setting |

The clock uses NixOS's servers (`nixos.pool.ntp.org`) on the
[NixOS edition](/docs/nixos) and Fedora's default on the image-based one.

### Rime Remote relay

Rime Remote lets a paired phone reach this machine. Its service,
`rime-remoted`, is on for every person's account, and it keeps one outbound
WebSocket open to Rime's relay at `wss://apex-relay.andrenijman.com`, even when
no phone is paired. It reconnects if the connection drops.

- The relay carries encrypted traffic it cannot read. It sees both ends'
  addresses, when a session runs and how much data moves. It stores nothing.
- The relay runs on Cloudflare Workers with Cloudflare's request logging on.
  The relay's configuration does not say what Cloudflare keeps, or for how
  long.
- While it runs, the service also announces itself on your local network over
  mDNS (`_rime-remote._tcp`).
- It opens no inbound port. LAN access needs `sudo rime firewall allow
  rime-remote`.
- The Android app asks GitHub's API for Rime Remote's releases each time it
  starts, to offer an update. Apart from that and a UnifiedPush distributor if
  you install one, the phone contacts only your paired computers and the relay.

To turn it off for your account:

```sh
systemctl --user mask --now rime-remoted.service
```

Use `mask`, not `disable`: the service is switched on for every account, and a
`disable` lasts only until your next login. `systemctl --user unmask
rime-remoted.service` allows it again.

To keep it but stay on your local network only, drop the relay:

```sh
systemctl --user edit rime-remoted
```

and add:

```ini
[Service]
ExecStart=
ExecStart=/usr/bin/rime-remoted
```

On the NixOS edition the program is
`/run/current-system/sw/bin/rime-remoted`.

Rime Remote also starts Rime's agent runtime. If you turn Rime Remote off and
still want agent sessions, or want [Closing the lid](/docs/lid) to keep working,
run `rime agent enable`.

### The update check

Two minutes after the machine starts, and every six hours after that, Rime asks
GitHub's container registry (`ghcr.io`) for a small file that names the newest
release, and tells you if there is one. It downloads no update and installs
nothing. On the image-based edition you can stop it with:

```sh
sudo systemctl mask --now rime-update-check.timer
```

On the NixOS edition system units are read-only, so that command does not work
there, and Rime has no setting for it yet.

### Release notes

On the NixOS edition, from release 2027.01.03, the notes come with the update
check, inside the signed release. Rime Shell then has nothing to fetch.

When an update has no notes with it, Rime Shell reads them from this site:
`https://rimeos.com/updates/index.json`, then one file for each release it is
missing. It asks again at growing intervals, up to about an hour apart, until it
has them, and keeps them in `~/.cache/rime-shell/release-notes.json`. These are
plain downloads of public files, with nothing about you or the machine added. Like
any web server, ours sees the address they come from; [Privacy](/privacy) says what
the site keeps.

Earlier releases ask rimeos.com after an update whether the release's page is up,
then open it in your browser. Rime has no setting that stops the fetching.
Turning off **Open what's new after an update** only stops the window from opening
by itself.

### NetworkManager's connectivity check

Every 300 seconds while a connection is up, NetworkManager fetches
`http://fedoraproject.org/static/hotspot.txt` over plain HTTP. This is how the
desktop can tell a hotel or campus sign-in page from a working connection.

To turn it off, create a file in `/etc/NetworkManager/conf.d/` with a higher
number than `21-rime-connectivity.conf`, for example
`/etc/NetworkManager/conf.d/99-no-connectivity-check.conf`:

```ini
[connectivity]
enabled=false
```

It applies once NetworkManager restarts; a reboot does it. Captive portals then
show as a connection that does not load.

### Fedora Count Me

This applies to the image-based edition only. rpm-ostree's Count Me sends Fedora's mirrors a weekly anonymous ping so Fedora
can count installations. Rime leaves it on and only stops a failed ping from
marking the system as degraded. To turn it off, mask Fedora's timer:

```sh
sudo systemctl mask rpm-ostree-countme.timer
```

### First boot: Flathub

Once the machine is online after the first boot, it adds the Flathub remote, once.
It installs nothing from it.

## Contacts only when you ask

- **`rime update`** updates Flatpaks and asks fwupd for firmware. The system itself
  comes from GitHub's container registry (`ghcr.io`) on the image-based edition,
  and from Rime's build cache (`cache.rimeos.com`), NixOS's (`cache.nixos.org`) and
  GitHub on the NixOS edition.
- **`rime install`** and **`rime search`** reach Flathub, and Rime's and NixOS's
  build caches on the NixOS edition or Fedora, RPM Fusion and any COPR you enabled
  on the image-based one.
- **Rime Search answers** (queries starting with `?`) go to Wolfram|Alpha only
  when local arithmetic cannot answer and you have supplied your own Wolfram|Alpha
  AppID.
- **The VPN tab** checks your public address at `api.ipify.org` when you connect
  a sing-box VPN.
- **`rime ai pull`** downloads models from Hugging Face.
- **Online accounts** you connect are contacted when you use them.
- **Rime Remote push notifications** go out only after a paired phone has
  registered a push endpoint. The message is a sealed envelope with no machine
  or project details in it.
- **The Claude and ChatGPT desktop apps**, if you install them, talk to their
  vendors when you use them. Neither updates itself on Rime.
- **Firefox** keeps Mozilla's defaults. Rime's policy sets only dark mode and
  the home page.

The system never updates on its own. Rime does not change the default of fwupd's
metadata refresh timer.

## What stays on the machine

- **Health reports.** `rime channel report` prints the five fields a report
  would contain and says nothing was sent. This build contains no code that
  sends it, and Rime runs no server to receive it. See
  [Update channels](/docs/channels).
- **The rollout slot** is derived from `/etc/machine-id` and never sent.
- **Metrics.** `rimed` serves its measurements on `127.0.0.1:9723`, reachable
  from this machine only.
- **Crash dumps** stay local, capped at 256 MB. There is no crash uploader.
- **`rime qualify`**, the hardware compatibility record, keeps nothing until you
  run `rime qualify consent grant`. Then it keeps results in
  `~/.local/state/rime/qualification.json`. `rime qualify consent decline`
  deletes them. `rime qualify export` writes a file where you choose, and
  nothing uploads it.
- **Agent handoff packets** stay on the machine.

## On a machine installed from an APEX-OS ISO

This page describes current Rime images. A machine installed from an APEX-OS
ISO (v2.1.0 or older) runs an older APEX-OS image, with the `apex` command,
until its first update. See
[Installed from an APEX-OS ISO](/docs/install#installed-from-an-apex-os-iso).
