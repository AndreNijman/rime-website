---
title: "Rollback"
description: "Go back to the previous system, keep a known-good one, and know what a rollback does not undo."
section: "Use"
order: 20
sources:
  - "https://github.com/AndreNijman/rime-os/blob/865a3f478/docs/rollback.md"
  - "https://github.com/AndreNijman/rime-os/blob/865a3f478/docs/recovery.md"
  - "https://github.com/AndreNijman/rime-os/blob/865a3f478/docs/update-channels.md"
  - "https://github.com/AndreNijman/rime-os/blob/865a3f478/rimed/rime/src/main.rs"
  - "https://github.com/AndreNijman/rime-os/blob/865a3f478/rimed/rime/src/ops.rs"
  - "https://github.com/AndreNijman/rime-os/blob/865a3f478/docs/boot-v2.md"
  - "https://github.com/AndreNijman/rime-os/blob/865a3f478/files/system/libexec/rime-migrate-from-apex"
verified: "rime-os@865a3f478"
---

## Go back to the previous system

```sh
sudo rime rollback
sudo systemctl reboot
```

`rime rollback` makes the system before the one you are running the default, so
it starts at the next boot. Nothing changes until you restart.

You can also pick an older system from the boot menu as the machine starts,
which is the way back when the new one does not reach a desktop.

The graphics driver is part of the system, so a rollback also takes back the
driver.

This page covers both editions of Rime. To leave NixOS for the image-based
edition you came from, use `sudo rime migrate back` instead; see
[The move to NixOS](/docs/nixos#if-nixos-does-not-work-out).

On a machine that has not taken its first update since the rename, the command
is `sudo apex rollback`.

## Keep a known-good system

**NixOS edition:** Rime keeps the newest three systems and the one you booted, and
removes older ones once a day. `sudo rime gc` does the same at once.

**Image-based edition:** it keeps two images, the one you booted and one more.

A run of bad updates can therefore push out the last one that worked. Before
anything risky, pin the one you are running:

```sh
sudo rime pin
```

It stays until you unpin it. On the image-based edition that is `ostree admin pin
--unpin` and its index, as `ostree admin status` lists it. The NixOS edition has
no command to unpin a system yet. (`rime update --unpin` is something else: it
ends a hold on one release.)

## What a rollback puts back, and what it leaves

A rollback takes back the OS, the kernel and its modules, the graphics
drivers, Rime Shell, the login screen and the boot splash.

It leaves these as the newer system left them. On the NixOS edition the parts of
`/etc` that belong to Rime go back too; your own settings there stay.

| Kept as it is | What that means |
|---|---|
| `/etc` | System settings, accounts, network connections, `/etc/rime/trust.conf`. |
| `/var`, including home directories | Your files and every setting in your home directory. |
| Software from `rime install` | It has its own rollback, `sudo rime pkg rollback`. |
| Flatpak applications | Managed by Flatpak, not by the system. |
| AppImages (image-based edition) | Pinned to the file you installed. |

Settings written by a newer Rime can meet an older Rime after a rollback. To see
which stores on your machine that applies to, and whether the older image can
still read each one:

```sh
rime schema status
```

It reads files only, so it is safe to run while you decide. `rime schema
migrate` runs machine-written stores forward to the current schema; it is a dry
run unless you add `--commit`, and it copies each file it changes first.

## Two bad updates in a row

Rime already guards against the second one. When a machine comes back from an
update with a problem the image could have caused (the GPU driver, Rime Shell,
the filesystem or the package extension), the next `sudo rime update` refuses
and points you at `sudo rime rollback`. `--force` overrides it. See
[Updating](/docs/updating).

With a pin as well, the system that worked stays on disk whatever happens next.

## No automatic rollback yet

Machines installed from the published ISO boot GRUB. The automatic rollback
Rime has designed counts failed boots through systemd-boot, and on a GRUB
machine it is inactive. If an update leaves you with a machine that does not
boot, pick the previous system in the boot menu.

The first starts after the move to NixOS are the exception: if nobody logs in
after two of them, the third is the old system again.

An update no longer changes the boot path by itself. To see which one your
machine uses and whether a boot counter is in effect:

```sh
rime boot status
```

## Rolling back across the rename (image-based)

The first boot of a Rime image moves state from the old APEX paths (for example
`/etc/apex` and `/var/lib/apex`) to the new Rime ones, and leaves a link at each
old path. An APEX image you roll back to still finds its data through those
links.
