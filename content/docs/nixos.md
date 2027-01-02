---
title: "The move to NixOS"
description: "Rime is built on NixOS now. What sudo rime update does to an older install, what comes along, what does not, and how to go back."
section: "Start"
order: 15
sources:
  - "https://github.com/AndreNijman/rime-os/blob/75e674950/files/system/libexec/rime-nixos-move"
  - "https://github.com/AndreNijman/rime-os/blob/75e674950/files/system/libexec/rime-migrate"
  - "https://github.com/AndreNijman/rime-os/blob/75e674950/files/system/nixos-move/nixos-move.json"
  - "https://github.com/AndreNijman/rime-os/blob/75e674950/docs/nixos/bridge.md"
  - "https://github.com/AndreNijman/rime-os/blob/75e674950/docs/nixos/update-client.md"
  - "https://github.com/AndreNijman/rime-os/blob/75e674950/docs/nixos/fedora-defaults.md"
  - "https://github.com/AndreNijman/rime-os/blob/75e674950/nix/modules/security.nix"
verified: "rime-os@75e674950"
---

## Two editions, for now

> **The move is on again since 2 January 2027.** It was paused on 30 December
> because it could not finish on some computers with an encrypted disk. Release
> 2027.01.02.4 has the fix.

Rime began as a container image built on Fedora's bootc. It continues on a system
built on **NixOS**. Until the move is over there are two editions:

| | NixOS edition | Image-based edition |
|---|---|---|
| Built on | NixOS | Fedora, delivered with bootc |
| Who has it | every machine that has moved | every new install until its first updates, and every machine that cannot move |
| Updates | yes | until 1 February 2027 |

Rime Shell and the `rime` command are the same in both. You can tell which one a
machine runs with:

```sh
grep ^ID= /etc/os-release     # ID=nixos on the NixOS edition
```

The [installer](/download) still puts down the image-based edition. No NixOS
installer has been published.

## How a machine moves

You start it, by updating as usual:

```sh
sudo rime update
sudo systemctl reboot
```

If a newer image is waiting, `rime update` takes that first. The next
`sudo rime update` after the restart moves the machine. So on a new install you
update and restart twice.

The move downloads about 4.5 GB, builds the NixOS system beside the old one, and
starts it at the next restart. It never begins on its own, only inside an update
you start. It waits for a later update if the laptop is on battery, if the
battery is under 30 %, or if the machine is offline. A move that fails removes
what it made, and the machine carries on as it was. That update then keeps the
old system up to date, and the same move is not tried again on its own. A move
that failed before the pause is tried once more, because 2027.01.02.4 moves
machines to a newer NixOS system.

To ask first, without changing anything:

```sh
sudo rime migrate check
```

### What can stop it

`rime update` names the reason and what to do about it, and so does `check`. The
usual ones:

- **Not enough space.** It needs 19 GB free plus the size of the old system, and
  room for the download. On a new install that is about 33 GB.
- **Another system's boot loader**, such as Windows', on the same boot partition
  as Rime's.
- **LVM, RAID or a separate `/home` filesystem.**
- **Secure Boot is on and Rime's key is not enrolled.** Enrol it, or turn Secure
  Boot off.

A machine that cannot move keeps receiving image updates until **1 February
2027**. After that date no more images are published. To stay on Rime, clear what
`check` names before then. The date given here earlier, 21 January 2027, no longer
applies.

## What comes along

- your home folder, accounts, passwords and settings;
- Wi-Fi networks, Bluetooth pairings, fingerprints and stored credentials;
- system-wide Flatpak apps;
- the data of system containers and virtual machines. You need
  `sudo rime install podman` before you can use it, and Rime has not shown that
  every one still starts;
- disk encryption, with the same passphrase, recovery key and TPM unlock.

## What does not

- **Packages from `rime install`.** Fedora packages do not run on NixOS as they
  are. Install what you need again; see [Installing software](/docs/packages).
  `/var/lib/rime/carry/var-report.txt` lists what was left behind.
- **Gaming and virtualisation.** Both start switched off:
  `sudo rime install steam` and `sudo rime install podman` bring them back.

## If NixOS does not work out

The old system stays on the disk and in the boot menu.

- **It does not start.** NixOS gets two starts. If nobody has logged in at the
  login screen by then, the third start is the old system again.
- **You want to go back.** Run this, then restart:

  ```sh
  sudo rime migrate back
  sudo rime migrate back --yes
  ```

  The first only says what it would do. After the second, the old system starts.

  Your home folder is then as it was at the move. Files you wrote on NixOS are
  not copied back; they stay on the disk, and the command says where, until you
  run `sudo rime migrate cleanup`.
- **You are happy with it.** After three good starts, free the space the old
  system holds:

  ```sh
  sudo rime migrate finish
  sudo rime migrate finish --yes
  ```

  The first lists what would be deleted and deletes nothing. The second deletes
  the old system, and **there is no way back after it**.

## What is different afterwards

| | NixOS edition | Image-based edition |
|---|---|---|
| Download for an update | only the parts that changed | image layers |
| Systems kept to go back to | the newest three, the one you booted, and pinned ones | the one you booted and one more, and pinned ones |
| `rime install` | Rime's catalogue, then Flathub | Fedora, RPM Fusion, COPRs, Flathub, `.rpm`, `.deb`, AppImage |
| An AppImage | make it executable and run it | install it with `rime install --allow-unsigned` |
| GNOME, KDE Plasma, COSMIC | `sudo rime install gnome`, `kde` or `cosmic` | not available |
| `rime env` | after `sudo rime install podman` | ready |
| `rime trust --gate` | is the running system a signed Rime release? | would the next update be accepted? |
| `sudo` for administrators | no password asked | asks for your password |
| SELinux | not used | on |

`sudo` without a password means that any program you run outside a sandbox can
become root when an administrator's account runs it. Agent sessions are not
affected: `sudo` does not work inside them.
