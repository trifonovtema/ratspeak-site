# Ratspeak LoRa site

The public site of an **unofficial** build based on
[Reticulum](https://reticulum.network), [Ratspeak](https://github.com/ratspeak/Ratspeak)
and URNS (RNode firmware). The official projects do not make or endorse it.
It does three things:

- **Flash a Heltec WiFi LoRa 32 V4** from the browser (Web Serial and
  esptool-js, desktop Chrome or Edge): update the firmware keeping settings
  and Bluetooth pairings, or install fresh after erasing everything, then
  store the firmware hash and check the board, as the firmware fork's
  `make rs-flash` / `make rs-bootstrap` do.
- **Set a connected board up** without its button: Board settings on the
  Flash page reads the screen, Bluetooth, WiFi and interference-avoidance
  settings from the board's EEPROM dumps (`ROM_READ`, `CFG_READ`) and
  saves the changed ones with the firmware's setting commands, reading
  them back to check; it also starts Bluetooth pairing, forgets paired
  phones and saves custom LoRa radio values, and the WiFi static address
  (`CMD_WIFI_IP`/`NM`/`GW`/`DNS`). The settings only the board's menu set
  (the URNS node, the Messenger, network stamps, the other Bluetooth and
  radio switches, GNSS and the clock) go through our firmware's
  `CMD_FORK_SETTINGS` (0xEE, from 1.86-tema.2; rnode-urns
  `ratspeak/README.md`), which also runs the menu's clock sync and radio
  clear and reads a status card; on older firmware they stay in the
  board's menu and the form says so. Every setting explains itself under
  "More".
- **Download the apps**: the Android APK and the macOS app, served by the
  site itself with a GitHub Release mirror, with install help; iPhone is
  explained (TestFlight later).

English and Russian, chosen from the browser's languages, with a switch.
Default domain: `rns.trifonovtema.ru`, on the same server as tema-slalom.

## Contents

- [Setup](#setup)
- [Develop](#develop)
- [Test](#test)
- [Build](#build)
- [Releases](#releases)
- [Docker](#docker)
- [Deploy](#deploy)
- [Make targets](#make-targets)
- [Flashing, step by step](#flashing-step-by-step)
- [Testing on a real board](#testing-on-a-real-board)
- [Licenses](#licenses)
- [Layout](#layout)

## Setup

Node 22 or newer and pnpm (the version is pinned in `package.json`;
`corepack enable` provides it).

```bash
make install          # pnpm install
make e2e-install      # Playwright's Chromium into .playwright (for make e2e)
```

## Develop

```bash
make dev              # http://localhost:5173, release from release/out (make release)
make dev-mock         # the same with the e2e fixture release and a simulated board
```

`make dev` serves the release that `make release` staged last
(`release/out/LATEST`) under `/firmware/` and `/files/`, the paths the
production server uses (`config/releasesPlugin.ts`), so a real board can be
flashed from `http://localhost` (a secure context, like HTTPS). Without a
staged release the Flash page says nothing is published yet.

`make dev-mock` needs no board: the e2e mode swaps Web Serial for a
simulated Heltec V4 (`src/shared/lib/fakeBoard`) that works normally. The
e2e specs give it faults (a pulled cable, another chip, a Bluetooth app
holding it) through `window.__RATSPEAK_FAKE_BOARD__`, set before the page
loads (`e2e/support.ts`).

## Test

```bash
make lint             # ESLint (FSD layer rules), Prettier --check, tsc
make test             # vitest: protocol, manifest, flash runner on the simulated board
make e2e              # Playwright: the whole UI against the simulated board
make check            # all of the above plus the build
```

- Unit tests sit next to the code (`*.test.ts`). The flash runner and the
  board session run against `FakeBoard`, which speaks the firmware's KISS
  commands, keeps an EEPROM and hash like the firmware, drops off USB on
  restart and comes back as a new port.
- e2e specs (`e2e/`) build the site with `--mode e2e`
  (`.env.e2e`: simulated board; the fixture release in
  `e2e/fixtures/release` is served under `/firmware/` and `/files/`) and
  serve it with `vite preview` on port 4175.

**CI** (`.github/workflows/ci.yml`, GitHub Actions) runs on every push and
pull request with read-only permissions: `pnpm install --frozen-lockfile`
(pnpm store cached), lint, unit tests, the Playwright e2e suite in
Chromium (cached in `.playwright`), the build, and `make deploy-syntax`
with ansible-core. Actions are pinned to commit ids, with the version in
a comment; a failed run keeps the Playwright HTML report and traces as an
artifact for a week. It deploys and releases nothing.

## Build

```bash
make build            # dist/
make preview          # http://localhost:4173
```

The site reads the release index from `VITE_RELEASE_INDEX_URL` (`.env`):
`/firmware/latest.json` on its own origin. `make release` writes GitHub
mirror links for `GITHUB_REPO` (default `trifonovtema/ratspeak-site`).

## Releases

### Where the files live

Everything the site uses comes from **its own server**:
raw.githubusercontent.com and GitHub release downloads are often slow or
blocked in Russia. GitHub keeps the source of truth and a mirror.

| What                                                      | On the site's server    | On GitHub                            |
| --------------------------------------------------------- | ----------------------- | ------------------------------------ |
| `latest.json` (newest release)                            | `/firmware/latest.json` | root of the orphan branch `firmware` |
| `manifest.json`, bootloader, partitions, boot_app0, app   | `/firmware/<tag>/`      | `<tag>/` on the branch `firmware`    |
| APK, macOS zip, firmware source archive, Ratspeak license | `/files/<tag>/`         | assets of the GitHub Release `<tag>` |

The `firmware` branch never merges into `main`, and `main` holds no
binaries. The downloads are not on the branch (the APK is near GitHub's
100 MB file limit).

### How the flasher finds the newest firmware

1. It fetches `/firmware/latest.json`:
   `{"schema":1,"version":"v2026.12.13","manifest":"v2026.12.13/manifest.json"}`.
2. The manifest names the images relative to itself, with their size,
   SHA-256 and flash offset. The site refuses a manifest with other offsets
   than flash.sh's (0x0, 0x8000, 0xe000, 0x10000) or an app larger than the
   app partition. Downloads are named `/files/<tag>/<name>`, each with a
   `mirror` URL on GitHub that the Downloads page links as "Mirror: GitHub".
3. Before writing, every image is downloaded and checked against its
   SHA-256, and the app's embedded hash (its last 32 bytes) against the
   manifest's `appHash`. Nothing is written if any check fails.

The manifest carries two firmware versions: `version` is what
`CMD_FW_VERSION` answers (`1.86`, upstream's protocol version) and
`forkVersion` our build, what `CMD_FORK_VERSION` answers
(`1.86-tema.1`). Each app has upstream's `version` (`1.1.1`) and our
`forkVersion` (`1.1.1-tema.1`, as Settings > About shows). The Flash and
Downloads pages show the `forkVersion`s. Manifests from before them
(no `forkVersion`) still load; the pages then show `version`.

A `<tag>/` directory never changes once written, so the server caches it
for a year; `latest.json` is `no-cache` and is written last, in one rename,
so a visitor gets one whole release or the previous one, never a mix.

Everything under `/firmware/` is sent with `Access-Control-Allow-Origin: *`:
the Tema Ratspeak app checks for updates by reading `latest.json` and the
manifest's `apps` from its own origin.

### Making a release

```bash
make release                       # or: TAG=v2026.12.13 make release
```

`scripts/release.sh`:

1. Takes the firmware build from `../rnode-urns/.pio_build/heltec32v4pa_urns/`
   and `boot_app0.bin` from PlatformIO, and checks the app's embedded hash.
   Our firmware version is made as the fork's `fw_version.py` makes it
   (MAJ/MIN from `RNode_Firmware/Config.h` plus `ratspeak/VERSION`, both
   read at the commit below, e.g. `1.86-tema.1`); the build writes it
   into `firmware.bin`, so the script stops if the binary does not carry
   it (built before `ratspeak/VERSION` changed: rebuild).
2. Checks that the build matches a commit: no uncommitted changes in
   rnode-urns, and no commit after the build changed a build input
   (otherwise: rebuild with `make rs-build` in rnode-urns, or set
   `FIRMWARE_COMMIT=<sha>` to the commit you built).
3. Archives rnode-urns at that commit:
   `rnode-urns-<sha12>-source.tar.gz` (the GPL source of the binaries).
4. Reads the apps' version with `fork/version.sh` in `APP_DIR`
   (`1.1.1-tema.1`; a checkout without it stops the release), copies the
   APK (`../dist/Tema-Ratspeak-<1.1.1-tema.1>.apk`, else the debug APK),
   zips the macOS app with `ditto` (the release bundle from
   `make mac-release` in the Ratspeak fork as
   `Tema-Ratspeak-<1.1.1-tema.1>-macos.zip`, else the debug bundle as
   `…-macos-debug.zip`, shown as a test build) and copies Ratspeak's
   `LICENSE` as `Ratspeak-LICENSE.txt`. All of it comes from `APP_DIR`
   (default `../Ratspeak`; a worktree of another branch works, e.g.
   `APP_DIR=../sos-wt make release`), and the Ratspeak
   commit at its HEAD goes into the manifest (`commit` on each app,
   `dirty` if the checkout had uncommitted changes) and the notes.
5. Writes `release/out/<tag>/firmware/manifest.json`, the downloads to
   `release/out/<tag>/assets/`, `release/out/<tag>/latest.json` and
   `release/out/<tag>/notes.md`, and the tag to `release/out/LATEST`.
6. Commits `<tag>/` and `latest.json` to the `firmware` branch in a local
   worktree (`release/firmware-worktree`; the branch is created as an
   orphan the first time).
7. Prints, and does not run, the commands to publish:

   ```bash
   make deploy-firmware                       # the site's own copy
   gh release create <tag> --repo trifonovtema/ratspeak-site \
       --title "Ratspeak LoRa <tag>" --notes-file release/out/<tag>/notes.md \
       release/out/<tag>/assets/*             # GitHub: source of truth, mirror
   git push origin firmware
   ```

Artifacts that are missing (no APK, no Mac app) are listed and left out.

## Docker

The image is optional (the recommended deploy needs no container):

```bash
make docker-build                  # ratspeak-site:local
make docker-run                    # http://127.0.0.1:8081, read-only as on the server (SITE_PORT=8082 make docker-run)
make docker-save                   # linux/amd64 image into release/ratspeak-site-image.tar
```

nginx runs as a non-root user on port 8080 inside, with the same headers as
the host config: CSP (`connect-src 'self'`), `Permissions-Policy:
serial=(self)`, immutable caching for `/assets/`, `no-cache` and an SPA
fallback for the rest. It holds no releases (`/firmware/` and `/files/` are
404 inside): the host's nginx serves those. Bind it to 127.0.0.1 only; the
host's nginx terminates TLS.

The CSP allows one inline script, `index.html`'s language pick for the
first paint, by its sha256 in both `docker/security-headers.inc` and the
Ansible `site.conf.j2`. After changing that script, put its new hash in
both (`config/csp.test.ts` fails until they match and prints it).

## Deploy

The site runs on tema-slalom's server under its own domain. tema-slalom's
Ansible nginx role already installed nginx and certbot, the ACME webroot
`/var/www/letsencrypt` and a certbot renewal hook. This repo's Ansible
(`infra/ansible`, role `ratspeak_site`) adds only the site's own pieces:

- `/etc/nginx/sites-available/zz-ratspeak-site` and its link in
  `sites-enabled` (named to sort after `tema-slalom`, so tema-slalom keeps
  answering requests for unknown host names, as now);
- a Let's Encrypt certificate for `rns.trifonovtema.ru`;
- **static mode (recommended)**: the build in
  `/var/www/ratspeak-site/releases/<content-hash>/`, `current` pointing at
  it, the last 3 builds kept;
- **container mode**: the image loaded from `make docker-save`, compose
  project `ratspeak-site` in `/opt/ratspeak-site`, on
  `127.0.0.1:8081`;
- **releases, in both modes**: the release `make release` staged last,
  uploaded from this machine to `/var/www/ratspeak-site/firmware/<tag>/`
  and `/var/www/ratspeak-site/files/<tag>/`, every file checked against
  the manifest's SHA-256 before and after the upload, then
  `firmware/latest.json` written last; the newest 3 releases are kept.
  The host's nginx serves them (`application/octet-stream` for `.bin`,
  `no-cache` for `latest.json`, a year for `<tag>/` files).

It never touches tema-slalom's nginx files, certificate, containers or
compose project; it stops if another enabled site already serves the
domain, or if another container uses the port; and it runs `nginx -t`
before reloading. If that test or a step before it fails, it undoes only
what this run changed (the previous site file put back, or a new one and
the link it added removed), leaves anything it did not touch, says which
it did, and does not reload nginx.

### First time

1. **DNS**: an `A` record for `rns.trifonovtema.ru` to the server's IPv4
   address. No `AAAA`: the server's nginx (tema-slalom's config and this
   one) listens on IPv4 only, so IPv6 clients would fail.
2. **Vault** with the server and e-mail (gitignored; the repo is public).
   An empty e-mail uses the certbot account already on the server
   (tema-slalom's); encrypting is optional, `make deploy` asks for the
   vault password only for an encrypted file:

   ```bash
   cd infra/ansible/inventories/prod/group_vars/prod
   cp vault.example.yml vault.yml     # host (IP or ssh alias), deploy user, e-mail
   ansible-vault encrypt vault.yml    # optional
   ```

3. **Certificate**: `make deploy-cert` writes the HTTP site (ACME location),
   runs

   ```bash
   certbot certonly --webroot -w /var/www/letsencrypt -d rns.trifonovtema.ru \
       --cert-name rns.trifonovtema.ru --agree-tos [--email <vault e-mail>] \
       --non-interactive --deploy-hook "systemctl reload nginx"
   ```

   and switches the site to HTTPS (HTTP redirects there).

4. **Site and release**: `make release` (if not done), `make deploy-check`
   (dry run with diffs), then `make deploy`.

By hand instead of Ansible: copy the rendered
`infra/ansible/roles/ratspeak_site/templates/site.conf.j2` to
`/etc/nginx/sites-available/zz-ratspeak-site`, `ln -s` it into
`sites-enabled`, run the certbot command above, `nginx -t`, then
`systemctl reload nginx`; copy `dist/` into
`/var/www/ratspeak-site/releases/<id>/` and
`ln -sfn releases/<id> /var/www/ratspeak-site/current`; copy
`release/out/<tag>/firmware/*` to `/var/www/ratspeak-site/firmware/<tag>/`,
`release/out/<tag>/assets/*` to `/var/www/ratspeak-site/files/<tag>/`, then
`release/out/<tag>/latest.json` to `/var/www/ratspeak-site/firmware/`.

### Updates

- **New firmware or apps**: `make release`, then the printed
  `make deploy-firmware` (the site switches to it at once), `gh release
create` and `git push origin firmware`.
- **Site changes**: `make deploy` (builds first). Container mode:
  `make docker-save` first and set `ratspeak_site_mode: container` in
  `infra/ansible/inventories/prod/group_vars/prod/main.yml`.
- `ANSIBLE_ARGS="--tags site"` deploys only the site's files;
  `--tags nginx` only the nginx site; `make deploy-firmware` only the
  release.

**Why upload from this machine and not fetch from GitHub on the server:**
the release is staged here anyway, and github.com and its release
downloads can be as slow from a Russian server as from a Russian visitor.
The other way (the server downloads `<tag>/` from the `firmware` branch
and the assets from the GitHub Release with `curl`, checks them against
the manifest and switches `latest.json`) would need no upload bandwidth
from your machine, but fails whenever GitHub is unreachable from the server.

Ansible (`ansible-core`, builtin modules only) must be installed on the
machine you deploy from; `make deploy-syntax` checks the playbook.

## Make targets

| Target                 | What it does                                                                                |
| ---------------------- | ------------------------------------------------------------------------------------------- |
| `make help`            | List of targets (the default)                                                               |
| `make install`         | `pnpm install`                                                                              |
| `make dev`             | Dev server on :5173 with the release from `release/out`                                     |
| `make dev-mock`        | Dev server with the fixture release and a simulated board                                   |
| `make lint`            | ESLint, Prettier check, TypeScript                                                          |
| `make fmt`             | Prettier and ESLint fixes                                                                   |
| `make test`            | Unit tests (vitest); `make test-watch`, `make coverage`                                     |
| `make e2e`             | Playwright e2e in Chromium (`make e2e-install` first; `make e2e-ui` for the UI)             |
| `make build`           | Production build into `dist/` (`make build-e2e`: the e2e build)                             |
| `make preview`         | Serve `dist/` on :4173                                                                      |
| `make check`           | lint, test, e2e and build: run before every push                                            |
| `make release`         | Stage a release, commit firmware to the local `firmware` branch, print the publish commands |
| `make docker-build`    | Build the nginx image                                                                       |
| `make docker-run`      | Run it on `127.0.0.1:$SITE_PORT` (8081)                                                     |
| `make docker-save`     | Save a linux/amd64 image for the container deploy                                           |
| `make deploy-syntax`   | `ansible-playbook --syntax-check`                                                           |
| `make deploy-check`    | Build, then the deploy with `--check --diff`                                                |
| `make deploy`          | Build, then deploy the site, nginx config and the staged release                            |
| `make deploy-firmware` | Upload only the staged release to the server                                                |
| `make deploy-cert`     | Only the nginx site and the certificate                                                     |
| `make clean`           | Remove build and test output                                                                |

## Flashing, step by step

The Flash page works in two steps.

**Step 1, Connect.** The user picks the port once. The site opens it in
normal (KISS) mode, without touching DTR or RTS and without a restart,
and only asks: `DETECT`, `FW_VERSION`, our `CMD_FORK_VERSION` (0xEF with
one 0x00, about a second's wait; rnode-urns `ratspeak/README.md`),
`BOARD`, `PLATFORM`, the running and stored firmware hashes (`HASHES`),
the device info (`ROM_READ`) and the radio settings (the firmware's
queries: a zero frequency or bandwidth, 0xFF for power, SF and CR). The
card shows the board, the firmware version, the firmware check, the
device info and the radio. The version is our build when the board
answers 0xEF, compared with the release on offer: "1.86-tema.2, this
release" (same app hash), "1.86-tema.1, older build than this release
(1.86-tema.2)", or newer; a board that stays silent shows `FW_VERSION`
alone, "1.86, not our build" (upstream URNS, or ours before tema.1). A board that never answers is new, blank, runs other firmware,
or is held by the Ratspeak app over Bluetooth: the card says to disconnect
the app and check again, and that a blank board is fine with a fresh
install. From the answers the page preselects and explains a mode:

| The board                                                       | Preselected                     |
| --------------------------------------------------------------- | ------------------------------- |
| answers, device info in place (this, an older or not our build) | Update firmware                 |
| does not answer                                                 | Fresh install                   |
| has no device info, or a damaged locked one                     | Fresh install                   |
| reports another board model                                     | nothing: "do not flash" warning |

For another board model (a V3, say, with its own RNode firmware) the page
warns that this firmware is only for the Heltec V4. The user has to pick a
mode and confirm once more ("Flash it anyway"); a fresh install then asks
its own question too. A mode the user picks holds for that board through
the flash and its restart; "Connect" or "Check again" brings the
recommendation back.

**Step 2, Flash** (enabled only while connected) closes the KISS
connection and hands the same port to esptool-js; the board tools use the
connected board the same way. Afterwards the page opens the board again
(it may come back as a new port after restarting) and refreshes the card.
"Disconnect" closes the port; leaving the page does too. Both first send
`CMD_LEAVE` (0x0A, 0xFF), as Ratspeak does when it detaches: `DETECT`
marks a host as connected on the board and only that clears it. Handing
the port to esptool sends nothing (the board restarts anyway). While the
connect step, a flash or a board tool works with the board, the other
buttons are disabled and leaving the page asks first.

What step 2 does, mapped to the firmware fork's tools
(`ratspeak/tools/flash.sh` in rnode-urns):

| Step               | Update firmware                                                                                | Fresh install                                                                         |
| ------------------ | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Download and check | every image against its SHA-256; the app's embedded hash                                       | same                                                                                  |
| Connect            | esptool-js resets the ESP32-S3 into its ROM bootloader (`default_reset`); refuses another chip | same                                                                                  |
| Erase              | –                                                                                              | `erase_flash` (EEPROM, settings, pairings, identity)                                  |
| Write              | bootloader 0x0, partitions 0x8000, boot_app0 0xe000, app 0x10000, compressed, MD5-verified     | same                                                                                  |
| Restart            | hard reset; waits for the board to come back on USB (it may ask to pick the port again)        | same                                                                                  |
| Device info        | read with KISS `ROM_READ`; written only if missing                                             | written (erase removed it)                                                            |
| Firmware hash      | `CMD_FW_HASH`, restart, read back the stored and running hashes                                | same                                                                                  |
| Radio              | – (the board keeps its saved settings)                                                         | standard settings; `RADIO_STATE` must report on; `CONF_SAVE`, reset (`make rs-radio`) |

"Update" writes all four images, as `make rs-flash` does (not only the
app): boot_app0 sets the board to boot app0, and the NVS with settings and
Bluetooth bonds is untouched.

The KISS part never toggles DTR or RTS. Board tools on the same page (only
for a board that answered in step 1) store
the running firmware's hash (`make rs-hash`) and apply the standard radio
settings, 868.825 MHz / 125 kHz / SF7 / CR 4/7 / 14 dBm, then `CONF_SAVE`
and reset (`make rs-radio`), refusing to save if the radio does not start.

**The log.** Below step 2 the page shows one log for the whole browser
session: its store lives at the app level, so it survives any navigation
inside the site (leaving the page during a flash asks first, see
LeaveGuard). It holds the port picked (USB ids), what Connect asked and
every answer (firmware and our build, or "no fork version", board model,
hashes, device info without its serial, radio), each flash step,
esptool-js's output, the board tools and every failure with its detail,
each line with its local time. esptool's pieces are joined into lines
("Connecting..." is ended later) and its "Writing at 0x... (N %)" lines
become one updating line per image; the last 400 lines are kept.
esptool-js prints the board's factory MAC address; the log keeps only its
maker part (`MAC: 48:ca:43:xx:xx:xx`), on screen and in Copy and Download.
The log opens while a flash runs and on a failure, folds after a flash
that went well, and scrolls with new lines unless the user scrolled up.
Copy puts it on the clipboard; Download saves
`ratspeak-flash-log-YYYYMMDD-HHMMSS.txt` with a header: the time with its
UTC offset, the site's address, the release and firmware, and the
browser's user agent (nothing else about the user; no board serial, no
full MAC). The failure alert keeps its error code, so clearing the log
does not lose what went wrong. The lines and the file are in English, like
esptool's output, whatever the page's language. The model is
`src/shared/lib/boardLog` (features write to it without knowing about each
other), the panel `src/features/BoardLog`.

**Device info without a signature.** `rnodeconf -r` signs the device-info
block with a private key on the flashing computer. A public web page cannot
hold such a key, so the site writes the same block (product 0xC3, model
0xC8, hardware revision 1, a random serial, the time, the MD5 checksum and
the lock byte) **unsigned**. The firmware's start-up check (`hw_ready`)
reads the block and its checksum, not the signature; the signature only
decides whether rnodeconf calls the device verified and whether the
display shows the signed-device logo.

## Testing on a real board

1. In rnode-urns: `make rs-build` (so the build matches HEAD).
2. Here: `make release`, then `make dev` (it serves that release under
   `/firmware/`, as the server will).
3. Chrome or Edge on the computer with the board: open
   `http://localhost:5173/flash`.
4. **Connect**: pick the board's port. Expect the card: Heltec V4, the
   firmware version as `make rs-version PORT=...` prints it (e.g.
   `1.86-tema.1`, with "older build" or "this release"; upstream firmware:
   `1.86`, "not our build"), device info in place, the saved radio
   settings, and no restart (the display stays as it was).
5. **Update**: "Update firmware" should be preselected; press "Flash".
   Expect all steps done, then pair from the app as before (pairings
   kept). `make rs-log PORT=...` in rnode-urns should show the
   radio up (no `hw=0`).
6. **Fresh install**: choose it, confirm the dialog. Expect "got a new
   one" (device info written). Delete the old pairing on the phone, pair
   again with the code on the board's display; the app's RNode interface
   should come online at 14 dBm.
7. **Board tools**: "Apply standard settings" (board restarts), "Store
   firmware hash" (board restarts, no error); no port picker for either.
8. **Board settings**: "Read settings", then change the brightness and
   the screen timeout and save: the board's screen follows at once and
   the page says "Saved". Change the rotation: the board restarts and
   comes back on its own. WiFi: own access point with a name and a
   password of 8+ characters, save, and the network should appear on a
   phone (no internet, 10.0.0.1). "Start pairing": the PIN on the page
   (or on the screen) pairs a phone. Set WiFi off again afterwards.
9. **Errors**: connect the Ratspeak app over Bluetooth, then Connect:
   expect the card's "does not answer" with the advice to disconnect the
   app; disconnect it and "Check again". Pull the cable mid-write: expect
   "disconnected", then Connect and flash again.
10. **Log**: after these, the log should hold esptool's real output (one
    "Writing at" line per image, the chip, the MD5 checks), each probe's
    answers and the failures once each; Download and Copy should give the
    same lines, and the .txt should have no full MAC (`MAC: xx:xx:xx` after
    the maker part).

## Licenses

- The **firmware** is GPLv3 (RNode firmware, URNS and this fork's changes).
  Every release carries `rnode-urns-<sha>-source.tar.gz`, the source of the
  exact commit built, linked on the Downloads page and in the manifest.
- **Ratspeak** is under the Reticulum License (Copyright (c) 2026 Ratspeak
  LLC). Its notice must accompany every copy: each release carries
  `Ratspeak-LICENSE.txt` and the Downloads page links it and summarises its
  terms (no use in systems meant to harm people, no use for AI or
  machine-learning training data).
- This **site's own code** is under the MIT License (`LICENSE`, "the
  ratspeak-site contributors"); the footer says so.

## Layout

Feature-Sliced Design, enforced by ESLint (`eslint.config.js`): a layer
imports only layers below it, and another slice only through its
`index.ts`.

```
src/
  app/        entry, router, providers (devices: Web Serial + esptool-js, or the simulated board)
  pages/      Home, Flash, Downloads, Network (setup code), Help, NotFound (lazy)
  widgets/    AppHeader, AppFooter, FlashWizard
  features/   FlashFirmware (plan, runner, state, UI), BoardTools, BoardLog (log panel, copy, download), SwitchLanguage
  entities/   Release (manifest, latest.json, verified downloads), RnodeBoard (KISS commands, device info, radio, board session)
  shared/     config (env, i18n with en/ru, routes, networkSetup), lib (kiss, md5, serial, esptool, fakeBoard, browser support, boardLog), ui (shadcn)
config/       Vite plugins: release/out and the e2e fixtures; the Network page's QR, drawn at build time
e2e/          Playwright specs and the fixture release
scripts/      release.sh, ensure_playwright_browsers.sh
docker/       nginx config for the image
infra/ansible deploy next to tema-slalom
```

The Network page shares one Ratspeak setup code
(`src/shared/config/networkSetup.ts`): to change it, make a new one in
Ratspeak (Settings → Network → Share setup → Copy link) and paste it there.
The page lists what the code holds by decoding it, and the QR is drawn from
it at build time, so neither can drift from the code. The page's texts describe today's
code in words ("my server", "two switches"); `setupCode.test.ts` pins that
code, so a new one fails the tests until the texts are read again.
