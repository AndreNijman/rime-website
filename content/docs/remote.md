---
title: "Rime Remote"
description: "Your agent sessions on an Android phone, and the phone working with the computer: notifications, messages, calls, photos, media, clipboard, files and a touchpad. Install the app, check it, pair it, and take a phone off again."
section: "Use"
order: 65
sources:
  - "https://github.com/AndreNijman/rime-os/blob/75e674950/docs/remote.md"
  - "https://github.com/AndreNijman/rime-os/blob/75e674950/docs/android-app.md"
  - "https://github.com/AndreNijman/rime-os/blob/75e674950/android/signing-certificate.sha256"
  - "https://github.com/AndreNijman/rime-os/blob/75e674950/rimed/rime/src/remote.rs"
  - "https://github.com/AndreNijman/rime-os/blob/75e674950/files/system/units/rime-remoted.service"
  - "https://github.com/AndreNijman/rime-os/blob/75e674950/relay/wrangler.jsonc"
verified: "rime-os@75e674950"
---

## What it is

Rime Remote is an Android app for the agent sessions on your Rime computers. It
lists every session on each computer you pair, the ones that need you first.
You can watch a session's live terminal, reply when it is waiting (typed, spoken
through Android's own recogniser, or as a photo or file), and pause, resume,
interrupt or stop it. You can also start a new one in any project, with its own
worktree.

Everything runs on the computer. The phone only shows and sends.

It also makes the phone and the computer work together: the phone's
notifications, messages, calls, photos and music on the computer, files and
the clipboard in both directions, and the phone as a touchpad and keyboard.
[Your phone and your computer](#your-phone-and-your-computer) lists them.
Each one is off until you turn it on.

It cannot approve anything that needs root. The phone shows what is waiting at
the machine, and can revoke permissions already given, but the approval itself
is always made at the computer. There is no setting that
changes this.

## Install it

You need Android 9 or later. Download the APK from
[Rime Remote's release](/download#remote) in a browser on the phone, and let
the browser install apps when Android asks.

Before you install it, you can check it came from Rime's build. On any machine
with the Android build tools:

```sh
sha256sum rime-remote-*.apk
apksigner verify --print-certs rime-remote-*.apk
```

The first line must match the SHA-256 on the download page. The certificate
digest `apksigner` prints must be

```
9b2418f3cd37ba2ae83cdaeec5068280e02dc64135fdb1bb9fcb247326a66c67
```

which is the fingerprint Rime publishes in
`android/signing-certificate.sha256`. Every Rime Remote release is signed with
that key, and Android refuses an update signed by any other, so this check
matters most for the first install.

### Updates

Each time it starts, the app asks GitHub for Rime Remote's releases. When a
newer one is out it says so, and **Update** downloads it, checks it against its
published SHA-256 and hands it to Android's installer.

## Pair it with a computer

1. On the computer, open **Settings › Devices › Pair a device**. It shows a
   code.
2. In the app, tap **Add a computer** and scan the code. If the camera can't,
   run `rime remote pair --text` on the computer and use **Paste a code
   instead** on the phone.

A code works once, for three minutes. Scanning it pins that computer's key on
the phone, and the phone makes a key of its own for that computer alone, kept in
Android's keystore behind your fingerprint or screen lock. You can pair several
computers.

The app keeps nothing else: no transcripts, no scrollback, no history, and it
is excluded from Android's backups.

## How it reaches the computer

On the same network, the phone connects to the computer directly, if you let
it in:

```sh
sudo rime firewall allow rime-remote
```

Otherwise, and away from home, it goes through Rime's relay. The connection is
end-to-end encrypted either way (Noise, X25519 and ChaCha20-Poly1305). The relay
is run by the Rime project. It carries encrypted bytes it cannot read, but it
does see both addresses, when you connect and how much data moves. The app
shows which path a connection took.

## Notifications

To be told when an agent is waiting for you, needs a permission decision,
finishes or fails, install a UnifiedPush distributor such as ntfy on the phone.
Rime Remote uses no Google services. Each notification carries a few encrypted
numbers; its text is written on the phone.

## Your phone and your computer

These need the current Rime Remote and an up-to-date Rime computer. Each is
off until you turn it on in the app, and Android asks for the permission it
needs when you do. On Android 13 and later, an app installed from a file may
first need **Allow restricted settings** in its App info before Android lets
it read notifications, SMS or the call log.

| What | Where you turn it on | On the computer |
|---|---|---|
| The phone's notifications, with replies | **Notifications on your computer**, then each app | They appear as "Pixel 8 · Signal". Dismissed on either side, they go from both. |
| SMS | **Messages on your computer** | `rime remote messages` reads conversations and sends from the phone's number. |
| Calls | **Calls on your computer** | A ringing call shows with Answer and Decline. `rime remote calls` lists recent calls. The sound stays on the phone. |
| Photos | **Photos on your computer** | `rime remote photos` lists the newest photos and screenshots and saves any of them. |
| What the phone is playing | **Media on your computer**, then each app | It shows in the Shell's player, which can play, pause, skip and seek it. |
| The computer's clipboard on the phone | **Get the computer's clipboard**, and **Send my clipboard to my phone** in Rime Settings | Text you copy lands on the phone. A password manager's copy is never sent. |
| Do Not Disturb on both | **Do Not Disturb follows your computer**, and **Do Not Disturb follows your phone** in Rime Settings | Turning it on or off on one side sets the other. |
| Touchpad and keyboard | `rime remote devices grant <phone> input on`, at the computer | The phone moves the pointer, clicks, scrolls and types while the computer is unlocked. Hyprland only for now. |

Some things need no switch:

- **Send to Rime.** Share text or files to Rime Remote from any Android app.
  Text goes to the computer's clipboard and files to its Downloads folder.
- **Send to the phone.** `rime remote send <phone> <files>` puts files in the
  phone's Downloads folder, and `--clipboard` or `--text` puts text on its
  clipboard. Only you can send, from a terminal or Rime Settings.
- **Find your phone.** `rime remote ring <phone>` plays its alarm sound for 30
  seconds, in silent mode too.
- **The Computer screen** in the app shows the computer's battery, power mode
  and whether an update is waiting. It can lock the screen and control the
  player and the volume. It cannot unlock anything.
- **Battery and signal.** `rime remote devices` shows the phone's battery,
  network and Do Not Disturb.
- **More than one computer.** Pair the phone with one computer and it can
  introduce your others, with no second code. Each one shows who joined and a
  Remove button.

After the phone restarts, nothing reaches the computer until you unlock it.
**Keep working after the phone restarts** lets the phone's own features
(battery, notifications, ring, media) work before that. It never lets a locked
phone reach your agents, the clipboard or the touchpad.

## Agents started from the phone

An agent you start from the phone runs on the computer and keeps going when you
put the phone away. By default it pauses while the computer's screen is locked.
To keep it running:

```sh
rime agent lock --remote continue
```

## Take a phone off

**Forget** in the app removes the computer from the phone, but the computer
still trusts that phone. To revoke it, on the computer:

```sh
rime remote devices
rime remote revoke <device>
```

Revoking takes effect at once.

## Turn Rime Remote off

Rime Remote's service, `rime-remoted`, runs in every account and keeps one
connection open to the relay. To turn it off for your account:

```sh
systemctl --user mask --now rime-remoted.service
```

A `disable` would last only until your next login, because the service is
switched on for every account.

It also starts Rime's agent runtime. If you still want agent sessions, or
[Closing the lid](/docs/lid) to keep working, run `rime agent enable`.
