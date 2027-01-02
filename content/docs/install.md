---
title: "Install Rime"
description: "Download and check the offline USB installer, write it to a stick, and install Rime. No connection needed. Plus the one extra step for machines installed from the old APEX-OS ISO."
section: "Start"
order: 10
sources:
  - "https://github.com/AndreNijman/rime-os/blob/63e30b065/docs/nixos/installer.md"
  - "https://github.com/AndreNijman/rime-os/blob/63e30b065/installer/rime-install-nixos.sh"
  - "https://github.com/AndreNijman/rime-os/blob/63e30b065/installer/rime-installer-gui"
  - "https://github.com/AndreNijman/rime-os/blob/63e30b065/installer/rime-installer-ended"
  - "https://github.com/AndreNijman/rime-os/blob/63e30b065/nix/release/floors.nix"
  - "https://github.com/AndreNijman/rime-os/releases/tag/v2.1.0"
  - "https://github.com/AndreNijman/rime-os/blob/75e674950/README.md"
  - "https://github.com/AndreNijman/rime-os/blob/1672d059/installer/build-live-iso.sh"
  - "https://github.com/AndreNijman/rime-os/blob/75e674950/docs/trust-enforcement.md"
  - "https://github.com/AndreNijman/rime-os/blob/75e674950/files/system/libexec/rime-migrate-from-apex"
verified: "rime-os@75e674950"
---

The installer is one USB stick with the whole system on it, both the plain one
and the one with gaming. It installs without a connection.

Already running Rime? You don't need it. `sudo rime update` keeps an install
current. For an older, image-based one, see
[Moving an older install](/docs/nixos). Only a machine installed from an old
**APEX-OS** ISO (v2.1.0 or older) needs
[an extra step](#installed-from-an-apex-os-iso).

## What you need

- A 64-bit PC with **UEFI**. A PC that can only start in legacy BIOS mode can't
  run Rime.
- A USB stick that holds the ISO. The [download page](/download#requirements)
  names the size. Writing the ISO erases the stick.
- **17 GB** of disk, or **19 GB** with gaming. The installer refuses a smaller
  disk before it erases anything. That covers the system and room for one update
  beside it. Your files, apps and games come on top.

| You install | Whole disk | Into an existing partition |
|---|---|---|
| Rime | 17 GB | 15 GB |
| Rime with gaming | 19 GB | 17 GB |

You need a connection afterwards, for updates and apps.

The installer cannot handle two things yet:

- Captive-portal Wi-Fi, such as hotel or airport sign-in pages. Skip the network
  page and connect after installing.
- Tablets with no physical keyboard. The account page needs one.

## Download and check it

Take the ISO from the [download page](/download). It shows the file's size and
SHA-256.

Check the download before you write it. A truncated ISO fails much later, in
ways that look like hardware faults. Compare the result with the SHA-256 on the
download page:

```sh
sha256sum rime-os-x86_64.iso
# macOS:
shasum -a 256 rime-os-x86_64.iso
```

On Windows, in PowerShell:

```powershell
Get-FileHash .\rime-os-x86_64.iso -Algorithm SHA256
```

The checksum tells you the file arrived intact, not who made it.
[Verify what you run](/docs/verify) covers what else is checked.

## Write it to a USB stick

Copying the file onto a stick is not enough: it has to be written as an image.
Writing it erases the whole stick. On Linux and macOS, naming the wrong
device erases that device instead, with no confirmation and no undo.

**Windows.** Use [Rufus](https://rufus.ie/):

1. Plug in the stick and open Rufus.
2. Under **Device**, select the stick. Check that the size looks right.
3. Under **Boot selection**, choose SELECT and pick the ISO.
4. Leave everything else as it is and click **START**.
5. If Rufus reports an *ISOHybrid image*, choose **Write in DD Image mode**.
6. Confirm the erase warning and wait.

[balenaEtcher](https://etcher.balena.io/) also works: select the image, select
the drive, Flash.

**Linux.**

```sh
lsblk        # find the stick by its SIZE, not only its name
sudo dd if=rime-os-x86_64.iso of=/dev/sdX bs=4M oflag=direct status=progress
sync
```

Write to the whole disk (`/dev/sdX`), never to a partition (`/dev/sdX1`).

**macOS.**

```sh
diskutil list                  # find the disk, for example /dev/disk4
diskutil unmountDisk /dev/diskN
sudo dd if=rime-os-x86_64.iso of=/dev/rdiskN bs=4m
```

## Keeping Windows

The simplest way is a second disk: give Rime the whole of it and leave Windows'
disk alone.

On one disk, Rime needs its **own EFI system partition** of at least 1 GB, beside
the partition it is installed into. It refuses to use Windows', because Rime
keeps its kernels there and never writes beside Windows' boot files. The
installer does not shrink Windows or make these partitions for you. Windows'
own tools can make both.

Back up first. Then, in Windows:

1. **Suspend BitLocker.** Control Panel, BitLocker, *Suspend protection*.
   Otherwise Windows can ask for its 48-digit recovery key at the next boot.
2. **Turn off Fast Startup.** Control Panel, Power Options, *Choose what the
   power buttons do*, untick **Turn on fast startup**. Fast Startup leaves the
   Windows partition half-hibernated, which is unsafe to resize.
3. **Make room.** Right-click Start, open Disk Management, right-click `C:` and
   choose *Shrink Volume*. Shrink it by at least 17,000 MB, or 19,000 MB with
   gaming, for both partitions together. Your own files need more on top.
4. **Make the EFI partition.** Disk Management can't, so open *Terminal (Admin)*,
   run `diskpart` and type these lines. `N` is the number of the disk you just
   shrank, from the list:

   ```text
   list disk
   select disk N
   create partition efi size=2048
   format quick fs=fat32
   exit
   ```

   `create` only uses free space. If it reports an error, stop and do not type
   the `format` line.
5. **Make the partition for Rime.** Back in Disk Management, right-click the rest
   of the unallocated space, choose *New Simple Volume* and accept the defaults.
   The installer erases this partition. It cannot use unallocated space.
6. **Restart into Windows once**, cleanly, before you install.

An install into an existing partition cannot be encrypted. The installer
refuses that combination.

## Boot the stick

Restart and open the one-time boot menu. The key is usually F12, sometimes F9,
F10 or Esc (ThinkPad F12, Dell F12, HP F9, Acer F12, MSI F11, ASUS Esc). Pick
the USB entry. If the stick is not listed, turn off **Fast Boot** in the
firmware setup.

The stick starts with Secure Boot on or off, through Fedora's signed boot loader
and kernel. Start it in UEFI mode.

**"Verification failed: Security Violation"** instead of the menu means the
computer did not read the stick correctly. Try another USB port on the computer
itself, then write the ISO again, then try another stick. Leave Secure Boot on:
it has just caught a damaged file.

The menu has three entries:

| Entry | Use it when |
|---|---|
| **Install Rime OS** | Start here. |
| **Install Rime OS (safe graphics …)** | The screen goes black after the menu. |
| **Install Rime OS (troubleshoot …)** | The stick is not found. It drops to a debug shell. |

The graphical installer appears after 30 to 60 seconds. From a slow stick it can
take a few minutes, and the screen says so.

## The installer, page by page

The installer has seven numbered steps. Three extra pages appear only when they
apply: choosing a partition, disk encryption and Secure Boot.

1. **Welcome.** Read it and continue.
2. **Keyboard and time zone.** Pick the layout, its variant and your time zone,
   then type into the test field and check what comes out. The disk passphrase
   prompt uses this layout at every boot, before anything else has loaded.
3. **Network.** Pick a Wi-Fi network and enter its password, or skip the page.
   The install itself needs no connection. The installer copies the connection
   into the installed system, so you are online at the first start. School,
   university and work networks also ask for a username.
4. **Disk.** Choose where to install, and tick **Include gaming (Steam)** if you
   want Steam and Gaming Mode with the system. You can add them later with
   `sudo rime install steam` and then `sudo rime update`. Nothing in the list is
   chosen for you. The installer never offers the stick you
   booted from. An empty list usually means the drive is in RAID or RST mode in
   the firmware; switch it to **AHCI** and rescan.
5. **Use.** The whole disk, or a partition you prepared.
6. **Account.** Choose a username: lowercase, starting with a letter or an
   underscore, no spaces. Set a password and a computer name.
   - **Encrypt this disk** (whole-disk installs only). LUKS2 over the whole
     system, ticked by default. You can say no. Use the eye icon to check the
     passphrase as you type it, because you will type it again at a boot prompt
     with one keyboard layout.
   - **Secure Boot.** Choose a one-time password to enrol Rime's
     signing key, or skip. Enrol even if Secure Boot is off today, so you can
     turn it on later without reinstalling.
7. **Confirm.** Every partition is listed as **ERASED**, **KEPT** or **SHARED**.
   Nothing has been written yet. Type `ERASE` to start. The confirmation is tied
   to the disk itself: the installer records each device's serial number, size
   and partition IDs on this page and checks them again before the first
   write, so a different drive swapped in meanwhile cannot be erased in its
   place.

### The recovery key

If you encrypted the disk, the last screen shows a **recovery key**, and Reboot
stays locked until you tick that you have written it down. The key opens the
disk when the passphrase does not, including when the keyboard produces the
wrong characters.

The installer does not keep a copy of the key. The last page offers to save it to
a USB stick you choose, and writes it nowhere unless you ask. Anyone who has that
stick can read the key and unlock the disk, so keep it away from the computer.

### A stick from an old installer

**Installers from v2.0.0 to v3.2.2 also tried to save a copy of the key on the
USB stick, without asking.** If you encrypted a disk with one of them:

1. Look on the stick's small EFI partition, labelled `RIMEEFI` or `APEXEFI`. A
   file manager may not show it by itself.
2. The file is `rime-recovery-key-NAME.txt`, or `apex-recovery-key-NAME.txt` from
   a v2 installer. NAME is the computer's name. Store the key somewhere safe, away
   from the computer.
3. Erase the whole stick, or at least delete the file. A deleted file can
   sometimes be recovered, so erasing the stick is safer.

There may be no such file: the installer could fail to write it.

### If the install fails

The last page says what failed and shows the end of the log. A photo of it is
usually enough to diagnose the problem. **Try again** starts over.

If the installer itself stops before it has changed a disk, it starts again by
itself, twice at most. After that, or if you close it, the screen says how far the
install got and what you can type:

- **Enter** opens the installer again. After a finished install it opens the last
  page, with the recovery key if there is one.
- **r**, then Enter, restarts the computer. Only after a finished install.
- **c**, then Enter, gives a command line. `exit` goes back.

What an unfinished install leaves behind can't be used. Open the installer and
install again.

If the installer keeps stopping, try another USB port on the computer itself, then
another stick. To look closer:

- Ctrl+Alt+F2 gives a login prompt: user `root`, password `rime`. That
  password belongs to the live installer only, never to the installed system.
- The logs are `/var/log/rime-install.log` and
  `/var/log/rime-installer-launch.log`.
- Nothing is written to any disk before you type `ERASE`, so a failure before
  that point has changed nothing.

Please [open an issue](https://github.com/AndreNijman/rime-os/issues) with the
photo or the log.

## First boot

Remove the stick and restart. An encrypted disk asks for its passphrase first.
Then log in with the account you created.

### Secure Boot

If you set a Secure Boot password, a blue **MOK management** screen appears
once. If it says *Press any key*, press one within 10 seconds. Choose **Enroll
MOK**, **Continue**, **Yes**, type the password, then **Reboot**. The screen is
there to confirm that a person is at the machine, and it always uses the US
keyboard layout. Do it soon: after about five minutes the computer may restart by
itself, without the key. If the screen comes again without **Enroll MOK**, choose
**Continue boot**, not **Reset MOK**.

If Secure Boot is on and the key is not enrolled, because you skipped it or
missed that screen, the computer stops at **bad shim signature**: the kernel is
signed with Rime's own key, which the boot chain trusts only once it is
enrolled. You can still enrol it, without the password:

1. Press a key twice to get the boot menu, and choose **Enrol the Rime OS Secure
   Boot key**.
2. On the blue screen, press a key and choose **Enroll key from disk**.
3. Open the EFI partition (`RIME-ESP`, or `EFI-SYSTEM` or `RIMEESP` on an older
   install), then `EFI`, `rime` and `rime-mok.der`.
4. Choose **Continue**, **Yes**, **Reboot**.

Or turn Secure Boot off in the firmware settings.

[Verify what you run](/docs/verify) says what Secure Boot does and does not cover
on Rime.

## Updates

The installed machine starts on the release the stick carries. Connect to the
internet and run `sudo rime update` to get the newest one. Every release is
checked against its signature before it is installed. See
[Updating](/docs/updating).

## Installed from an APEX-OS ISO

Until 2026-09-28, Rime was APEX-OS, and the installers published before v3.0.0
(APEX-OS v2.1.0, v2.0.0 and older) install an APEX-OS image. A machine
installed from one of them says APEX until its first update, and its command is
`apex`, not `rime`. That first update needs the steps below. Machines installed
from a Rime installer skip all of this.

### The first update

This account comes from reading the source code. Nobody has reproduced it on a
real v2.1.0 install yet.

**What goes wrong.** The update client in the v2.1.0 image trusts one signer:
the old `apex-os` build workflow. Every image published since 2026-09-28
13:45 UTC is signed by the renamed `rime-os` workflow, so by the source the
first `sudo apex update` on a fresh v2.1.0 install stops at the signature check.
Machines installed from v2.0.0 are in the same position. A machine that ran
`apex update` between 03:37 and 13:45 UTC on 2026-09-28 received an in-between
release that trusts both names, and is not affected.

**If the machine has nothing on it yet**, the simplest route is to reinstall
from the [Rime installer](/download).

**Why not `apex update --allow-unverified`.** That would get past the check, but
it runs the rest of the old client too, including its boot-migration step. On a
machine with Secure Boot off, that step can try to move the machine from GRUB to
systemd-boot using a version of the helper that could leave a machine unable to
update if the trial boot failed. The steps below skip the old client entirely.

#### 1. Ask what the update would do

This needs no root and changes nothing:

```sh
apex trust --gate
```

If it says the update would deploy, run `sudo apex update`, reboot, and skip to
step 5. If it refuses and names the `rime-os` signer, continue.

#### 2. Verify the image on another computer

cosign is not in the package sources Rime uses, so run this on a computer that
has it:

```sh
cosign verify ghcr.io/andrenijman/rime-os:rime \
  --certificate-identity https://github.com/AndreNijman/rime-os/.github/workflows/build-image.yml@refs/heads/main \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com
```

cosign prints the digest it verified (the `docker-manifest-digest` field). Note
it.

#### 3. Switch to the Rime image

```sh
sudo bootc switch ghcr.io/andrenijman/rime-os:rime
```

This one command uses bootc directly, which checks no signature itself. That is
acceptable here, once, because you verified the image in step 2 and check the
result in step 4. Afterwards, use `rime update` as normal: it is the command that
checks signatures.

#### 4. Check what was staged, then restart

The tag can move between your check and the download, because every build
republishes it. Confirm that the staged image is the digest you verified:

```sh
sudo bootc status
```

If the staged digest differs, verify that digest with cosign before you restart
(`cosign verify ghcr.io/andrenijman/rime-os@sha256:…` with the same two flags).
If that verification fails, do not restart: a staged image does not run until
you boot it. Otherwise:

```sh
sudo systemctl reboot
```

#### 5. After the restart

The machine now runs Rime and tracks `ghcr.io/andrenijman/rime-os:rime`. At this
first boot it moves its state from the old APEX paths to the new ones, and leaves
links at the old paths so a rollback can still find it. `rime` is the command
from now on; `apex` still works and prints a one-line note.

```sh
rime trust --gate
```

It should report a verified signature, and from now on `sudo rime update` checks
every image itself. The updates that follow also
[move the machine to NixOS](/docs/nixos), if it can move.

If anything is wrong after the restart, `sudo rime rollback` and a reboot take
you back to the v2.1.0 image. See [Rollback](/docs/rollback).

#### Don't turn the check off

Setting `signature=off` in `/etc/apex/trust.conf` also gets an update through,
but it stays off: the first Rime boot moves `/etc/apex` to `/etc/rime`, so every
later update would deploy without a signature check. If you already did it,
delete that line once you are on Rime.

