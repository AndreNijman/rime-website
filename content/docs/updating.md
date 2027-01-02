---
title: "Updating"
description: "What sudo rime update does, in order, every flag it takes, and what can stop it."
section: "Use"
order: 10
sources:
  - "https://github.com/AndreNijman/rime-os/blob/75e674950/rimed/rime/src/main.rs"
  - "https://github.com/AndreNijman/rime-os/blob/75e674950/rimed/rime/src/ops.rs"
  - "https://github.com/AndreNijman/rime-os/blob/75e674950/README.md"
  - "https://github.com/AndreNijman/rime-os/blob/75e674950/docs/trust-enforcement.md"
  - "https://github.com/AndreNijman/rime-os/blob/75e674950/docs/update-channels.md"
  - "https://github.com/AndreNijman/rime-os/blob/75e674950/files/system/libexec/rime-boot-migrate"
  - "https://github.com/AndreNijman/rime-os/blob/75e674950/Containerfile.core"
  - "https://github.com/AndreNijman/rime-os/blob/75e674950/docs/live-update.md"
  - "https://github.com/AndreNijman/rime-os/blob/9ad31f132/docs/nixos/updates-and-release.md"
  - "https://github.com/AndreNijman/rime-shell/blob/01ce5aae/src/services/ReleaseNotesService.qml"
  - "https://github.com/AndreNijman/rime-shell/blob/01ce5aae/src/services/ReleaseService.qml"
verified: "rime-os@75e674950"
---

## The short version

```sh
sudo rime update          # the newest release, then your software, Flatpaks and firmware
sudo systemctl reboot     # start it, if the update says a restart is needed
sudo rime rollback        # if something broke: go back to the previous one at the next boot
```

Rime is one signed system. An update puts the new release beside the one you are
running, and switches over what it safely can straight away. The rest waits for a
restart. The OS, the kernel, the graphics drivers, Rime Shell, the login screen
and the boot splash belong to one release, so they update together and roll back
together. Rime Shell has no updater of its own.

Rime looks for a new release shortly after it starts and every six hours, and
tells you when there is one. It never installs one on its own.

`rime update` works differently inside the two editions of Rime.
[The move to NixOS](/docs/nixos) says which one you have.

## On the NixOS edition

`sudo rime update`, in order:

1. **Reads the signed channel document**, which names the current release, then
   that release's own signed list of parts. Both must carry the signature of
   Rime's release workflow.
2. **Downloads only the parts you don't have**, as small differences where it
   can. Every part must match its hash in the release and carry the signature of
   Rime's or NixOS's build cache.
3. **Installs the release for the next start**, and switches it over live when
   that is safe. It does not do so while a game runs or the screen is locked. A
   new kernel, NVIDIA driver, glibc or systemd always waits for the restart.
4. **Updates the rest:** software from `rime install`, Flatpak apps and firmware.

| Flag | What it does |
|---|---|
| `--check` | Report what is available. Installs nothing. |
| `--plan` | Show what the update would do. |
| `--download-only` | Fetch the release and stop. |
| `--no-live` | Leave everything for the next start. |
| `--no-deltas` | Download whole parts instead of differences. |
| `--pin RELEASE`, `--unpin` | Stay on one release, or follow the channel again. |
| `--skip-firmware`, `--skip-flatpak` | Leave those out. |

### From Settings

**Settings → Updates → Update now** runs the same update in the background. It
asks for an administrator's password in a window of its own, and you can close
Settings while it works. The page shows how much is downloaded, how fast it goes
and how long is left, then the steps after it. The bar shows a ring and a
percentage beside the clock; press it to open the page. An update started in a
terminal shows in both places too.

Releases up to 2027.01.02.5, and the image-based edition, open a terminal on
`sudo rime update` instead.

### What's in this update

From release 2027.01.03, while an update is waiting, **Settings → Updates →
What's in this update** opens the release notes in a window of their own. The menu
of the bar's update icon has it too. The notes arrive with the check that finds the
update, inside the signed release, so you can read them before you download
anything and without a connection. **On the web** opens the same notes on
rimeos.com.

After an update the window opens once by itself. It doesn't take the keyboard, and
it waits while something is fullscreen. To get a notification instead, turn off
**Open what's new after an update** in Settings, **Advanced, Other settings**.

If an update brings no notes, Rime Shell
[fetches them from rimeos.com](/docs/privacy-on-rime#release-notes).

### After it

`rime live status` says what was switched over and what waits for a restart. To
undo an update, use `sudo rime rollback`; `rime live apply` and
`rime live rollback` belong to the image-based edition.

The rest of this page describes the **image-based edition**, down to
[How much it downloads](#how-much-it-downloads). On that edition `rime update`
also performs the [move to NixOS](/docs/nixos), once the machine is on the newest
image.

On a machine installed from an APEX-OS ISO (v2.1.0 or older) that has not
taken its first update yet, the command is `apex`, and that first update needs
extra steps. See
[Installed from an APEX-OS ISO](/docs/install#installed-from-an-apex-os-iso). `apex` keeps working on Rime as another name for
`rime`, and prints a one-line note when you use it.

## What changes without a restart (image-based)

After the new image is checked and staged, `rime update` works out which parts
of it can run now, and switches only those over:

- **Rime Shell**, in each logged-in session (a locked session, or one running
  a game, waits);
- **the Hyprland configuration**;
- **Rime's own tools and services** (`rime`, `rimed`, `rime-remoted`) and Rime's
  unit files.

Each part is checked once it runs: a restarted service must be up on the new
binary, the Shell must report the new revision, Hyprland must report no
configuration errors. If a check fails, the previous files are put back and the
command reports it. The kernel, the graphics drivers, system libraries,
systemd and the compositor wait for a restart, and the command says which
restart each one needs. Nothing is written to `/usr`: the switched parts sit in
a layer under `/run` that disappears at the restart, when the staged image
carries the same files.

```sh
rime live status          # what was switched over, and what waits for a restart
rime live explain         # why each part did or did not switch
sudo rime live apply      # switch over what waited for an unlock or a game
sudo rime live rollback   # put the switched parts back
```

Machines installed with the composefs storage backend do not switch anything
over yet; everything waits for the restart.

## Before you update (image-based)

```sh
sudo rime update --check   # is there an update? downloads nothing
rime trust --gate          # would the signature check accept it? no root, stages nothing
```

`--check` asks bootc whether a newer image exists and asks fwupd about firmware.
It does not run the signature check. `rime trust --gate` does: it resolves the
tag your machine follows, fetches the signature for whatever that tag points at
now, and prints the decision `rime update` would reach. It exits 1 if the update
would be refused.

## What `sudo rime update` does, in order (image-based)

1. **Checks the last update.** If the machine came back from its previous update
   with a regression, it stops here. See *The regression stop* below.
2. **Checks the signature** of the image it is about to deploy: the one the
   registry serves now, not the one you booted. See *The signature check* below.
3. **Checks the staged rollout.** A signed rollout document can hold a machine
   back for a while. None has been published, so today this never holds
   anything. See [Update channels](/docs/channels).
4. **Records what is running**, so the next update can tell whether this one
   caused a problem.
5. **Moves the machine to NixOS**, if no newer image is waiting and the machine
   can move. The update then ends there. See [The move to NixOS](/docs/nixos).
6. **Stages the new image** with `bootc upgrade`. A machine still following an
   `apex-os` tag moves to the `rime-os` name instead (see below).
7. **Updates the rest:** the packages you added with `rime install`, then
   Flatpak applications, then firmware through fwupd. A Flathub outage never
   fails an OS update.

If rpm-ostree layered packages block the image step, the update says so and
points at `sudo rime pkg adopt`. See [Installing software](/docs/packages).

## Flags (image-based)

| Flag | What it does |
|---|---|
| `--check` | Report what is available. Downloads and stages nothing. |
| `--skip-firmware` | Skip the fwupd pass. |
| `--firmware-only` | Run only the firmware pass and leave the OS image alone. Cannot be combined with `--skip-firmware`. |
| `--skip-packages` | Skip refreshing the packages you installed with `rime install`. |
| `--skip-flatpak` | Skip updating Flatpak applications. |
| `--force` | Update even though the last update left this machine with a regression. It also takes a release a staged rollout is holding back. It does **not** skip the signature check. |
| `--allow-unverified` | Deploy once even though the image's signature does not verify. It prints the full refusal first. |
| `--fsync` | Keep ostree's per-object fsync on during the download. About half the speed (8 MiB/s against 14.6 MiB/s, measured), in exchange for durability if power fails mid-update. |

## After the update (image-based)

Restart to use the new image:

```sh
sudo systemctl reboot
```

Until you restart, the running system is unchanged. `/etc`, `/var` and your
home directory carry over into the new image as they are.

To see what you are running:

```sh
rime changelog
```

It prints `bootc status`, then the image reference your machine follows and that
image's labels, such as the source revision and the Rime Shell revision it was
built from. The labels are read from the registry, so they describe what the tag
points to now; after a newer build that is not the image you booted. It prints
no written changelog; the release notes are on [/updates](/updates). If
`bootc status` cannot run, for example without root, it prints
`rpm-ostree status` instead.

## The signature check

`rime update` refuses to deploy an image whose signature does not verify. What
it checks, and what it leaves out, is on [Verify what you run](/docs/verify).
The defaults are:

```text
signature=enforce
provenance=warn
```

`provenance` is the signed SBOM attestation. To change either on your machine,
write only the keys you want to `/etc/rime/trust.conf`; it wins per key over the
image's defaults. Each key takes `enforce`, `warn` or `off`:

| | `enforce` | `warn` | `off` |
|---|---|---|---|
| verified | deploy | deploy | deploy |
| fails to verify | refuse | refuse | warn, deploy |
| none published | refuse | warn, deploy | warn, deploy |
| could not be checked | refuse | warn, deploy | warn, deploy |

Things worth knowing:

- **Offline, under `enforce`, the update is refused.** Nothing can be verified
  without the registry.
- **"Does not verify" and "could not be checked" are different messages.** The
  first says the image is not what it claims to be. The second says your
  machine could not find out, for example because the registry was unreachable.
- **`--allow-unverified` and `--force` are separate.** Getting past the
  regression stop never turns off the signature check.
- **Running `bootc upgrade` yourself skips the check.** Only `rime update`
  applies it. The containers policy that bootc reads accepts any image.

## The regression stop

If the machine came back from its last update with a problem the image could
have caused, the next `rime update` refuses:

```text
rime: this machine came back from its last update with a problem, so the next
      one is being held.
  gpu-driver: no driver is bound to the discrete GPU
  systemd unit failed: rime-shell.service

Go back with `sudo rime rollback`, then reboot.
Take it anyway with `sudo rime update --force`.
```

Four things count: the GPU driver, Rime Shell, the filesystem and the package
extension. Network problems do not count, because an update did not cause them
and refusing the next one would strand you on the release that broke you. The
check runs on your machine only, and nothing is reported anywhere.

## Moving from `apex-os` to `rime-os`

Every build is published under both `ghcr.io/andrenijman/rime-os` and the old
name, `ghcr.io/andrenijman/apex-os`, with the same digest, the same tags and a
signature under each name. A machine that follows a tag of the old name checks
whether the new name serves the same tag. If it does, the update verifies it and
runs `bootc switch` to it. If the switch fails, the update checks the old name
and upgrades under it instead.

The tag name stays the same: a machine on `apex-os:apex` moves to
`rime-os:apex`. Every tag in use today points at the same image. A machine
pinned to a digest, or following a fork's image, never moves.

## How much it downloads

The image is built in four layers (kernel, core, base, image), so an ordinary
release moves only the thin top layers. A release that rebuilds the kernel or
core layer is a larger download for every machine.
