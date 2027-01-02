# rimeos.com

The website for Rime: product pages, the release record the OS links to after
an update, downloads and docs. Built from `RimeOS_Website_Master_Specification_v1.md`
in this directory.

The site does not imitate Rime Shell. Its demo desktops are recordings of the
real Shell, and the rest runs the Shell's own code: motion, springs, colour
roles and the Drift bar's plates are rime-shell's files, vendored byte for byte and
hash-pinned; palettes come from Rime's own matugen command.

```sh
npm install
npm run dev          # http://localhost:4321
npm run build        # gates + astro build + postbuild gate → dist/
npm run preview
npm test             # unit tests (vitest)
npm run test:e2e     # Playwright: Chromium, Firefox, WebKit (needs a build)
npm run check        # astro check (TypeScript 6)
npm run launch-gates # what must be true before the site goes public
```

Node 22+. `npm run scenes` needs matugen 4.2 (the version Rime ships).

## Layout

```
content/
  updates/<id>/release.yaml   one file per release: the page, its JSON and the feeds come from it
  docs/*.md                   user docs (collection schema in src/content.config.ts)
  journal/*.md                engineering notes
  wallpapers.json             every scene the site may show, with source and licence
  darkroom.json               GENERATED, not committed: Darkroom's versions (npm run darkroom)
  downloads.json              GENERATED from the GitHub release (npm run downloads)
assets/wallpapers/            scene sources (the wallpapers Rime ships: the bird and the city)
src/
  vendor/rime-shell/          GENERATED: motion.js, spring.js, roles.js, plates.js + LICENSE @ SOURCE.json ref
  motion/                     policy (Reduce Motion), Spring (rAF, wall clock), BarBody port, recorder
  geometry/                   theme.mjs: ThemeSet.qml's token table; bar.mjs: the site's bar, laid out by plates.js
  scripts/                    client islands: frame, stage, rail, search, lab, filters
  components/ layouts/ pages/
  data/scenes.json            GENERATED palettes, wallpaper shade and sky (npm run scenes)
  data/password-shapes.json   GENERATED from rime-shell's materialpath.js (npm run shapes)
  styles/generated/           GENERATED motion.css (npm run tokens) and scenes.css
scripts/                      generators and gates (each file says what it does)
tests/unit tests/e2e tests/visual
public/_headers               security and cache headers (applied by Cloudflare's asset server)
public/media/shell/           GENERATED recordings of the Shell (scripts/build-stage.mjs)
deploy/                       the Worker that serves dist/ at rimeos.com
```

## How the Shell's code gets here

`scripts/sync-shell.mjs` copies four files from a rime-shell revision and wraps
each (the originals end in a `module.exports` guard that is dead in a browser
module). The text between the `BEGIN/END VERBATIM` markers is the Shell's,
unedited; `SOURCE.json` records the ref and a sha256 per file.

- every `npm run build` checks the hashes (offline);
- `npm run verify:vendor` compares with `git show <ref>:<path>` in `../rime-shell`;
- to move to a new Shell revision: `npm run vendor:shell -- --ref <rev>`, then
  `npm run tokens`, `npm run shapes`, `npm test`, and look at the site.

`src/motion/body.ts` is `BarBody.qml` for the web: four springs (left, right,
top, height) stepped together, drawn with the Shell's own `plates.js`. The site
map and search (a sheet grown from the clock's plate), the download card and the
scrubber on `/shell` all run on it. `src/geometry/bar.mjs` lays the site's three
plates out with the same file, on the server, so nothing moves when the script
arrives.

## The recordings

Every desktop on the site (home, Shell, Personalise) is the real Rime Shell:
rime-shell's `shell.qml` at a pinned revision, recorded by `scripts/capture/`
and published by `scripts/build-stage.mjs`.

```sh
git -C ../rime-shell archive <rev> | tar -x -C /var/tmp/shell && git -C ../rime-shell rev-parse <rev> > /var/tmp/shell/.rime-shell-commit
SHELL_ROOT=/var/tmp/shell scripts/capture/capture-all.sh /var/tmp/rime-capture   # several hours without a GPU
node scripts/build-stage.mjs /var/tmp/rime-capture                                # public/media/shell, src/data/stage.json
```

- **Where it runs:** a private headless labwc, the compositor of the Rime
  Floating session (rime-shell's own `tests/lib/headless.sh` sandbox: private
  HOME, runtime dir and session bus), one output at 3840 × 2400 scale 2. Nothing
  appears on the desk.
- **One line differs from that revision:** under labwc it numbers workspaces
  from 0 (`src/services/compositor/LabwcBackend.qml`, `idx: i`). The published
  recordings were made with `idx: i + 1`, so the bar reads "1" as it does in the
  other session.
- **What is real:** the Shell's code and a fresh install's settings, the fonts
  and icons installed on the machine, and each scene's palette (the `source`
  block of `src/data/scenes.json`, i.e. matugen through the Shell's template).
- **What is canned:** agent sessions for the Agent Center (`fakes/rime` answers
  `rime agent list --json` and `rime request pending --json` from
  `fakes/agents.json`, in rime-os's own shapes), Wi-Fi, the music player, Bluetooth, brightness,
  uptime and the account name (`scripts/capture/fakes/`), the NetworkManager and
  UPower the bar reads for its Wi-Fi and battery icons (a private system bus,
  `fakes/system-bus.py`, on the real interfaces' introspection XML), three notifications
  sent on the private bus inside the notification service's 500 ms start-up
  grace (so no toast is ever on screen), and the clock.
- **Time:** `clockshift.so` (LD_PRELOAD, the shell process only) starts every
  session at 09:41 on 2 January 2027 and dilates every clock the shell reads
  (`CAP_SPEED`, 3.125 times by default; 4 for the published set). The shell draws
  each transition over that many times as many frames, and `cut.py` plays the
  recording back that much faster, so springs,
  Qt animations, timers and the Dashboard's seconds all come out at real speed.
  Qt's animation driver is the time-based one (`QSG_USE_SIMPLE_ANIMATION_DRIVER`);
  the default steps 16.67 ms per frame, which is only right at a steady vsync.
- **Clips:** each take is one continuous lossless master through a few
  states; `cut.py` finds each transition's first moving frame, cuts it to the
  start of the next (so clips chain on the same frame), crops it to what differs
  from the resting desktop, and encodes AV1 and H.264. The page shows the rest
  still and plays clips over it, feathered at their inner edges (`stage.ts`).
  A working agent's badge breathes for as long as it works, so the Agent Center
  takes are marked `ambient`: pixels that move while a state is at rest are left
  out when `cut.py` looks for a transition's start and settle.

## Palettes

`npm run scenes` (scripts/build-scenes.mjs):

1. regenerates the city wallpaper's palette with matugen and refuses to continue
   unless it matches the Shell's test fixture byte for byte;
2. runs `matugen image <wall> --source-color-index 0 --type scheme-content -m <mode> --dry-run -j hex`
   in an empty HOME for every published scene, maps the result as
   `rime-shell-colors.json.example` does, and resolves it with `roles.js`;
3. rejects any mapping that misses WCAG AA where the site uses it;
4. writes responsive AVIF/WebP/JPEG wallpapers, and works out how much shade the
   photo needs behind a page's heading and the colour the photo fades into on a
   phone.

The output is committed; `npm run scenes:check` diffs a fresh run against it.
Only scenes with `publish: true` in `content/wallpapers.json` are built. The six
wallpapers inherited with rime-shell are recorded there with `publish: false`:
they have no licence on record.

## Releases

A release is `content/updates/<id>/release.yaml` (schema in
`src/content.config.ts`, after spec §8.3). From it the build makes:

| URL | What |
|---|---|
| `/updates/<id>` | the page (spec §8.1): highlights, areas, fixed, known issues, provenance, rollback |
| `/updates/<id>?from=<id>` | the same page plus "you updated from…" and every release crossed, computed in the browser from the static index |
| `/updates/<id>.json` | machine-readable record |
| `/updates/index.json` | every release, newest first, with predecessors |
| `/updates/latest` | 302 to the newest (Cloudflare `_redirects`; a static fallback page elsewhere) |
| `/updates/feed.xml`, `rss.xml`, `feed.json` | Atom, RSS, JSON Feed |

**IDs** are `YYYY.MM.DD` by the promotion date in AWST, with `.2`, `.3`… for a
second promotion the same day. Releases from before the rename keep
`apex-vX.Y.Z` and `product: apex`; the chain of `predecessor` fields is one
line from the first release to the newest (a unit test holds it to that), so
`?from=` works across the rename.

**Order of publishing** (spec §9.2): the page and its JSON go live before the
image tag users receive is promoted. `npm run build` fails if any release in
the index lacks its page or JSON, or if they disagree.

**Every release gets a page without anyone writing one.** Releases from
2027.01.03 carry their own notes, but Rime Shell still reads
`/updates/index.json` and `/updates/<id>.json` when an update came without them,
its "On the web" button opens `/updates/<id>`, and older releases wait for that
page before they open it. `scripts/sync-releases.mjs`
writes the record for any release newer than the newest one here: the release
id, Shell revision and digest come from the published image's labels
(`rime-os:daily-<commit>`), the build and date from the rime-os build-image
run, and the changes from the pull requests merged into rime-os and rime-shell
since the release before. Releases of the NixOS edition are found through its
channel document (`rime-os:nix-channels`): each release manifest's annotations
carry the same three facts, and its `issued` time dates it. Both editions take
ids from one sequence, so an id published by both is one record. A pull request that should read well on the page
says so in its body:

```md
## Release note

What someone using Rime notices, in a sentence or two.
```

Without that section the change is listed by its title, and the rest of the
body is never used: it is written for a reviewer, not for the site. `docs`,
`chore`, `ci`, `test`, `build` and `style` pull requests, any labelled
`skip-release-notes`, and any whose release note is `none`, are left off. The
section's `<!-- -->` guidance (both repositories' pull request templates
carry one) is never copied. A record on main is never overwritten, so
a hand-written one (or a generated one polished and committed) always wins.
`node scripts/sync-releases.mjs --dry-run` prints what it would write.

### The OS side (spec §7, not in this repository)

After a forward update, Rime Shell shows what changed once per user, in a window
of its own (rime-shell `src/services/ReleaseService.qml` and
`ReleaseNotesService.qml`). The notes come inside the signed release. Without them
it fetches `/updates/index.json` and `/updates/<id>.json` from here, so the address
and shape of those files are a contract with installed machines. Its "On the web"
button opens `/updates/<id>?from=<previous id>`. Releases before 2027.01.03 open
that address in the browser after an update instead. The site is informational
only; nothing here decides whether an update is installed.

## Darkroom

`/darkroom` is the page of [Rime Darkroom](https://github.com/AndreNijman/rime-darkroom).
Its downloads, release notes and earlier versions are the list Darkroom's own
release workflow publishes (`releases/feed.json` on its main branch). The
deploy workflow compares that list with `rimeos.com/darkroom.json` and deploys
when they differ, so a new version needs no edit here. It is scheduled every 15
minutes, but GitHub starts scheduled runs late (4 to 9 hours apart in December
2026). To have a version on the site within minutes, start the workflow after
publishing: `gh workflow run deploy.yml -R AndreNijman/rime-website`.

- `npm run darkroom` writes `content/darkroom.json` from the published list;
  `npm run darkroom -- --from tests/fixtures/darkroom-feed.json` uses the example.
- Without that file there is no page and no link to one.
- `src/lib/darkroom-feed.mjs` checks the list: a file that isn't in that
  version's GitHub release, or without a size and SHA-256, is refused. If the list is missing
  or wrong, the site keeps what it shows. A list with no versions takes the page down.
- What the page says the app does is checked by hand against Darkroom's
  `FEATURES.md`. Change the Windows warning once the installer is signed.
- `node scripts/darkroom-pictures.mjs <folder>` publishes new pictures; what
  isn't in the folder stays. `DarkroomCompare.astro` lays photos over the
  picture of the window, so the divider and the filmstrip work. Those photos
  (`lanterns`, `plane`) are before and after an edit in Darkroom, in the same
  3:2 crop. The lantern photo is Andre Nijman's; the plane is Evelyn's, and the credit
  under the window has to stay with it. The phone pictures
  hold the lantern photo too.

## Gates

- **build** (`scripts/postbuild.mjs`): every release has page + JSON and they
  agree; every internal link, `#anchor`, `src` and `srcset` resolves; every
  `<img>` has `alt`; no `style=""` attributes (the CSP forbids them); JS per page
  under budget. Also writes `_redirects`, `security.txt` and the social cards.
- **unit** (`tests/unit`): vendored files unedited; springs frame-rate exact;
  panels opening, closing and turning round; the plates swept through recorded
  trajectories; every palette clears its floors; release chain,
  highlights, sources, `?from=` arithmetic.
- **e2e** (`tests/e2e`): every page loads with no console errors or CSP
  violations in three engines; the site works without JavaScript; keyboard and
  focus behaviour of the frame; axe (dark and light); visual baselines.
- **launch** (`npm run launch-gates`): facts outside this repo that must hold
  before going public.

### Phones

`tests/e2e/phone.spec.ts` holds every page to no sideways scroll at 390 and
320 px and 44 × 44 px touch targets (inline links in running text excepted),
and checks the site map and download sheet on a touch screen. Tools for a
closer look, all against a running site (default `http://127.0.0.1:8788`):

| | |
|---|---|
| `node tests/tools/mobile-audit.mjs <dir>` | overflow, small targets and side-scrollers at 390/360/320; full-page shots |
| `node tests/tools/mobile-ix.mjs <dir>` | the frame's menu, search, download sheet and stage with motion on |
| `node tests/tools/iphone-check.mjs <dir>` | the same checks in WebKit as an iPhone (run it in the Playwright container) |
| `node tests/tools/desk-shots.mjs <dir>` | full-page desktop shots of every page, to diff before and after a phone change |
| `node tests/tools/hidden-leaks.mjs` | elements with `hidden` that still display |

Phone layout lives in each component's own `@media (max-width: 760px)` and
`(pointer: coarse)` rules; the phone's bar is 50 px high, so each plate
is a full 44 px target.

WebKit needs system libraries an immutable host may lack; run it in
Playwright's container:

```sh
podman run --rm --network host -v "$PWD":/work -w /work \
  mcr.microsoft.com/playwright:v1.62.1-noble npx playwright test --project=webkit
```

## Security headers and privacy

Astro writes a per-page CSP meta tag with a hash for every inline script and
style (`security.csp` in `astro.config.mjs`); `public/_headers` adds
`frame-ancestors`, HSTS and the rest. Fonts and images are self-hosted; there
are no third-party requests, no cookies and no analytics.

## Deploying

rimeos.com is `dist/` served by one Cloudflare Worker with static assets
(`deploy/`). The asset server applies `public/_headers` and `public/_redirects`
as Cloudflare Pages would. The Worker sends `http://` and `www.` to
`https://rimeos.com`, answers byte ranges for the stage's clips (the asset
server ignores `Range`, and Safari will not play a video without `206`).
rimeos.com is its only address: `workers_dev` and `preview_urls` are off.

**`.github/workflows/deploy.yml` deploys it**: on every push to main, and every
15 minutes if rimeos.com lacks a published release (the site looks, because
rime-os holds no credential for this repository). A missing release gets its
record written (see Releases), kept on the `release-records` branch so it is
written once, built through the same gates as CI, deployed, and then asked for
on rimeos.com. It needs the repository secret `CLOUDFLARE_API_TOKEN` (a
Cloudflare API token with Account → Workers Scripts → Edit) and the variable
`CLOUDFLARE_ACCOUNT_ID`. By hand, from a checkout:

```sh
npm run build
npx wrangler deploy -c deploy/wrangler.jsonc --env production   # Worker rimeos-production
```

`build.format: "file"` and `trailingSlash: "never"` make `/updates/2026.09.28.4`
answer 200 from `2026.09.28.4.html`; `html_handling: "auto-trailing-slash"`
sends `/shell/` to `/shell`. The two hostnames are attached to the Worker as
Workers Custom Domains, outside the config.

## Licence

MIT (`LICENSE`). The files in `src/vendor/rime-shell/` are Rime Shell's, under
its own MIT notice (`src/vendor/rime-shell/LICENSE`). The two wallpapers
are photographs from rime-os. The recordings in `public/media/shell/` are of
Rime Shell running.
