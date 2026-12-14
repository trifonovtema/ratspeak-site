# AGENTS.md

Guidance for coding agents working on the Ratspeak LoRa site. Read
`README.md` first: what the site does, how releases reach it and how it is
deployed.

## What this repository is

- A public static site (Vite, React 19, TypeScript, Tailwind 4,
  shadcn/Radix, react-router, a small in-house i18n in
  `src/shared/config/i18n`) on the same stack as
  `../../tema-slalom/front/tema-slalom`. No backend.
- `main` holds the site. The orphan branch `firmware` (firmware images,
  manifests, `latest.json`) and the GitHub Releases (APK, macOS zip,
  firmware source, license) are the source of truth for releases, written
  only by `scripts/release.sh` and the user's `gh`/`git push`; never merge
  `firmware`, never put binaries on `main`.
- The site serves every release from its own server (`/firmware/`,
  `/files/`; `make deploy-firmware` uploads the staged one): GitHub is slow
  or blocked in Russia, so it is only linked as a mirror. Do not make the
  site fetch from GitHub.
- The firmware is built in `../rnode-urns` (its own AGENTS.md) and the apps
  in `../Ratspeak`. This repo only reads their build output; do not change
  those repos from here.
- tema-slalom shares the production server. `infra/ansible` may only add
  this site's own nginx file, certificate, directory and compose project.
  Never edit tema-slalom's repo, nginx files, certificate or containers.

## Commands

```bash
make help
make dev / make dev-mock     # real board via release/out / simulated board
make lint test               # before every commit
make check                   # lint, test, e2e, build: before every push
make release                 # stage a release; prints the publish commands
make deploy-firmware         # upload the staged release to the server (only when asked)
make deploy-check            # dry run of the deploy (needs the vault)
```

## Checks

1. `make lint test` pass before each commit; `make check` (adds e2e and the
   build) before a push. `make e2e` needs `make e2e-install` once.
2. UI changes: look at them in `make dev-mock` (desktop and a phone width)
   in both languages, and keep or extend the Playwright specs.
3. Flashing logic: unit-test it against `FakeBoard`
   (`src/shared/lib/fakeBoard`). When the firmware's behaviour matters
   (KISS commands, EEPROM layout, restarts), check the firmware source in
   `../rnode-urns` and make the fake behave the same; say in the commit
   what was verified on a real board and what was not.
4. Deploy changes: `make deploy-syntax`, and render changed templates and
   run `nginx -t` on them (e.g. in `nginx:stable-alpine`). Never run the
   playbook against a server unless the user asks.
5. Docs: update `README.md` when commands, the release format or the
   deploy change.
6. CI (`.github/workflows/ci.yml`) runs `make check`'s steps and
   `make deploy-syntax` on every push and pull request. Keep it read-only
   (`permissions: contents: read`), with actions pinned to commit ids and
   the tag in a comment (`uses: owner/action@<sha> # vX.Y.Z`; look the id
   up with `gh api repos/<owner>/<action>/git/ref/tags/<tag>`, and for an
   annotated tag `git/tags/<sha>`); it must never deploy, release or reach
   a server.

## Code rules

- **Feature-Sliced Design**, enforced by ESLint: layers
  `app > pages > widgets > features > entities > shared`; a layer imports
  only lower layers; other slices only through their `index.ts`
  (`@/entities/Release`, never `@/entities/Release/model/...`); inside a
  slice use relative imports. `shared` has segments (`ui`, `lib`, `config`)
  and no slices.
- Pure logic goes in `model/` or `shared/lib/` with vitest tests next to
  it; components stay thin. Hardware is reached only through the `Devices`
  context (`useDevices()`), so tests and e2e can swap in the simulated
  board.
- Every visible string is in `src/shared/config/i18n/locales/en.ts` and
  `ru.ts` (same keys; a test checks). Write Russian as a native speaker
  would, not as a translation.
- Never toggle DTR/RTS in the KISS part, never ask for or embed a private
  key, and never write to a board before every downloaded file has passed
  its SHA-256 check.
- Accessibility: one `h1` per page, labelled regions, `aria-live` for
  progress, keyboard-usable controls (Radix gives most of it).
- No `any`; prefer discriminated unions for states.

## Commits and pushes

- Message: `area: present-tense sentence about what users get` (`flash:`,
  `release:`, `site:`, `i18n:`, `e2e:`, `deploy:`, `docker:`, `docs:`,
  `dev:`, `ci:`), a body that explains why, one topic per commit, plus the
  co-author line your harness requires.
- Do not push, create GitHub repos or releases, or deploy unless the user
  asks. `make release` prints the `make deploy-firmware`,
  `gh release create` and `git push origin firmware` commands for the user
  to run.
- The working tree may hold the user's uncommitted work: never use
  `git stash`, `git reset --hard`, `git checkout -- <path>`, `git clean` or
  `git restore`. To build another revision use `git worktree add`.

## Before every push: staff review

Before each push to GitHub, run the `staff-review` skill
(`.claude/skills/staff-review/SKILL.md`) in a **new subagent** on everything
the push adds: base `origin/main` (or the repository's first commit if
`main` was never pushed). Give it the goal of those commits in one or two
sentences, the checks that apply, and what it cannot run (a real board, the
server). Act on the report: fix blockers and important findings in new
commits, then push, and tell the user what the review found. Commits that
only answer that review need no second review before the push.
