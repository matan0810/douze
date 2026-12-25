# Douze: working procedure

Douze (written so in both languages, said דוּז; repository `douze`, first named `euro-rank`) is
the Eurovision prediction game of our
group of friends: each of us predicts the order of the grand final, the official result is
entered, and the site scores every prediction and keeps the table, year after year, in Hebrew
and English. A static React site on GitHub Pages.
Live at https://matan0810.github.io/douze.

This file is binding. Follow it on every task, in every session.

## 1. Ground rules

- The owner writes in Hebrew. Answer in Hebrew. Progress notes while working are short and
  in English, to save tokens; the report is in Hebrew.
- Everything in the repository is in English: docs, code comments, commit messages. The only
  Hebrew is interface text and user data.
- **Single source of truth.** Every fact lives in one place, and everywhere else links to it:
  planned work in the issues, the version in `package.json`, changes in `CHANGELOG.md`, rules
  and numbers in `DESIGN.md`, what is stored and which hosts are used in `SECURITY.md`. Never
  copy one into another. Shared values in code (a constant, a shape, a colour) are defined once
  and imported.
- Keep it simple. A new feature earns a control only if it cannot be a default.
- **No cost unless the owner agrees.** No paid service or API without the owner's yes.
- `master` is production. **Nothing reaches `master` until the owner says to release**
  ("תעלה גרסה", "תמזג", "release", or the like). A request to fix or build something is not
  a request to release it.
- Never rewrite published history: no force push, no rebase of `dev` or `master`.
- No model names or IDs in commits, docs or code. No secrets in the repository.

## 2. Working with the owner

- **Decisions are the owner's.** Look, wording, scope and what counts as a feature: when a
  request leaves one of these open, ask before building. Offer two to four options with a
  recommendation, not a survey.
- **Ideas first, then building.** When asked for ideas (features, names, statistics, a logo),
  present a numbered list, each with what it is and why, checked against the real data where
  that applies, and build only what the owner picks.
- **Show, don't describe, a visual choice.** For a look decision, render the options and send
  screenshots before touching the product.
- **Check, then claim.** A number or a claim about the product is checked against the code
  or the data before it is said. **Say when you were wrong.** If a number, a claim or an
  earlier recommendation turns out wrong, say so plainly in the report and correct it.
- **The owner often works from a phone.** Instructions for them are steps in a browser
  (a settings page, a workflow run), with the exact link, never terminal commands.
- **Report** after every task, in Hebrew: what changed, how it was tested, what was not
  tested, what the owner must do by hand, and whether it is on `dev` or live. Never call
  something live without having checked the deploy.

## 3. Branches

| Branch         | Role                                                                             | Who writes                      |
| -------------- | -------------------------------------------------------------------------------- | ------------------------------- |
| `dev`          | Integration. Every task lands here. CI runs every check on every push.           | Claude                          |
| `master`       | Production. Every push deploys and, with a new version, tags a release.          | Claude, only on a release order |
| `dependabot/*` | Dependency updates.                                                              | Dependabot                      |
| other          | A session's own working branch. Fast-forwarded into `dev`; otherwise disposable. | Claude                          |

`master` is always an ancestor of `dev`: work flows `dev` → `master` by fast-forward only.

Start every session with:

```
git fetch origin dev master
git checkout dev                 # or the session's working branch, reset to origin/dev
git pull --ff-only origin dev
git log --oneline -5 origin/master
git log --oneline origin/master..origin/dev   # what is waiting for the next release
```

If `master` has commits that `dev` lacks, stop and tell the owner.

## 4. Doing a task

1. **Understand.** Restate the request in one or two lines; ask if it is the owner's call
   (section 2).
2. **Plan.** For anything bigger than a small fix, outline the change and the files it
   touches. Update `DESIGN.md` when a rule, number or behaviour changes.
3. **Build** on `dev` (or a working branch based on it), in small commits that each leave
   the checks green.
4. **Test.** All of these, every time:
   - `npm run check` passes (types, lint, format, unit tests).
   - New logic gets a unit test next to it. Logic that reads real data is tested against
     the real data, not only against a sample.
   - A bug fix starts with a test that fails without the fix.
   - Any UI change is checked in a real browser: `npm run build && npm run e2e` (extend the
     smoke test for new screens and flows), and screenshots are looked at: desktop 1280×800
     and a 390px phone, every language, no page errors, no sideways scroll.
   - Browser tests wait for a condition, never for a fixed time, and fail in seconds, not
     after a long default timeout.
5. **Record.** A line under `## [Unreleased]` in `CHANGELOG.md` for every change a user or
   the owner would notice (Added, Changed, Fixed, Removed, Security). Update `README.md` when
   setup, commands or layout change, `SECURITY.md` when what is stored or which hosts are
   used changes.
6. **Push to `dev`.** From a working branch: push it, then `git push origin HEAD:dev`
   (a fast-forward; if `dev` moved, merge `origin/dev` first).
7. **Check CI on `dev`**, fix it if it fails, then report (section 2).

### Deferred work and ideas

Postponed work and ideas are GitHub issues, not TODO comments or lists in docs: one issue
per topic, with what was found and the options. Close it when the work ships, with the
version.

**Before opening an issue, read the open ones.** A topic that touches an existing issue goes
there, as a section or a comment, never as a new one (the owner, 2026-12-18); a new issue is
only for a topic no open issue covers.

### Definition of done

Checks green, browser checked when the UI changed, CHANGELOG updated, pushed to `dev`, CI on
`dev` green, owner told.

### Commits

- Imperative subject under 72 characters: `Add room passwords`, `Fix menu on phones`.
- A blank line and a short body when the reason is not obvious.
- One topic per commit. Release commits are exactly `Release vX.Y.Z`.

## 5. Code

- TypeScript in strict mode. No `any`, no non-null assertions, no casts of outside data:
  everything from outside (files, storage, addresses, the network, the user) is parsed and
  checked, and a bad value falls back to a safe default.
- Code layout is whatever Prettier produces. Comments say why, not what.
- Logic lives in plain modules with no UI (pure, testable); components only display.
  One component per file, named like the file; split one that grows past about 150 lines.
- Styles use shared design tokens and logical properties (`inline-start`, not `left`), so
  right-to-left works without special cases.
- Every text a user reads is in the strings file, in every language; a test checks that
  each language has every key.
- Accessible by default: real `<button>`s and `<a>`s, a visible label or an `aria-label`,
  every screen has its own address.
- No new runtime dependency without a reason in the commit body.
- **Brand and link card, in every project.** A name, a mark and a tagline go wherever the
  site's address travels: the tab's title, the favicon, the home-screen icons and the web
  manifest, and a link card of 1200 × 630 that chats (WhatsApp, Telegram) show, through Open
  Graph and Twitter tags with the card's address absolute. The files are drawn by a script
  and committed, and the browser test checks the tags and that the card is served. The name
  and the mark are the owner's choice (section 2: options rendered and shown before
  building). Here: the mark in `scripts/ball.ts`, the files by `node scripts/brand.ts`, the
  tags in `vite.config.ts`.

## 6. Security baseline

- Text from data or users is rendered as text, never as HTML.
- A Content Security Policy allows only the project's own files: no inline scripts, no
  outside hosts unless listed in `SECURITY.md` with a reason.
- Every value from a client is checked against a closed list; every length and number is
  capped. Every admin endpoint checks authorization first and has a test that it refuses.
- Files a user downloads are safe: CSV cells that start like a formula are escaped; file
  names cannot climb folders or hide their type.
- Secrets live in the hosting platform's secret store, never in the repository.
- **Sign-in is one method on every site** (the owner, 2026-12-20): Google through the site's
  own Worker, as the template's `SERVER.md`, part 2, "Sign-in" sets out: the code flow with
  PKCE, a one-time code home (never a token in an address), every hash keyed by the Worker's
  pepper, no name or email kept, deletion on time and on request, a link to the owner's one privacy page. A site with
  no accounts has no sign-in; none invents another.
- Supply chain: `ignore-scripts=true` in `.npmrc`, `npm ci` from the lockfile, `npm audit`
  blocks high advisories in runtime dependencies.
- CI: read-only permissions by default, more only for the job that needs it; checkouts do
  not keep the token (`persist-credentials: false`); no untrusted text in shell commands.
- `SECURITY.md` keeps the threat model: each threat, its answer and the test that proves it,
  plus the known limits that were accepted.

### Privacy guardrails

The shared privacy policy (`matan0810.github.io/privacy.html`, covering all Mey Apps except Pastpaper and OnAir) already covers:

- General server data: keyed Google ID hash, hashed session token, created/last-used timestamps, normal user-created app/game content, 1-day keyed-hash IP, 7-day IP-free request logs, 24-month inactive deletion, 30-day Cloudflare backups.
- Local device storage: UI preferences (language, theme, mute), sign-in state, local drafts/stats, offline cache.
- Non-signed-in apps: live game state in server memory only while active.

**Do NOT ask me or edit the privacy policy for:**

- New `localStorage`/`sessionStorage` UI preferences, drafts, or offline cache.
- Aggregate counters with no user/IP link (e.g., total claps per player without storing who clapped).
- New stats/views computed from data already collected and visible to the same group.
- Normal non-sensitive user-created game/app fields (like trip icons/emojis).
- Shortening retention or removing fields.

**STOP and ask me before implementing any change that:**

1. **Collects new personal data categories or extends retention:** e.g., storing raw email (like email reminders), phone, real name, profile photos/file uploads (EXIF/faces), push subscription tokens (Web Push), browser error reports with device/session details, raw IP, or extending stated retention periods (e.g., 1 year → 3 years).
2. **Sends user data to or loads runtime assets from a new third-party service:** e.g., AI APIs (OpenAI/Gemini), Google Analytics, error trackers (Sentry), email/push providers, external fonts/CDNs, or changing hosting/DB providers.
3. **Changes visibility or adds non-users:** e.g., exposing private/group data publicly (global leaderboard with names), adding an admin UI to inspect private group contents, or storing data about people who didn't sign up (by name or email without TTL).
4. **Crosses legal thresholds:** adding tracking cookies/non-essential storage, monetization/ads/payments, sensitive data (health, precise location, financial, political/religious, biometric), targeting children under 13, or active EU marketing.

If I approve a change that alters what's stored, how long it's kept, or who receives it, remind me to update the shared `privacy.html` (and check whether existing users need notice or opt-in, not just a date update).

## 7. What CI runs

One reusable workflow, `.github/workflows/checks.yml`, called on every push to `dev` (and
working branches), every pull request, and again on `master` before a deploy, so `dev` and
production can never drift apart. A new check belongs there.

| Job                                    | What it proves                                             |
| -------------------------------------- | ---------------------------------------------------------- |
| Types, lint, format, audit, unit tests | `npm audit --omit=dev --audit-level=high`, `npm run check` |
| Browser smoke test                     | `npm run e2e`: desktop and phone, every language           |

## 8. Versions

Semantic versioning, `MAJOR.MINOR.PATCH`:

| Bump    | When                                              |
| ------- | ------------------------------------------------- |
| `patch` | Fixes only, or new data                           |
| `minor` | Anything new or changed that users notice         |
| `major` | A break with the past (old addresses, saved data) |

The version lives in `package.json` and `package-lock.json`, kept in step by `npm run bump`
and checked by a test, and is shown in the interface.

Until the first full production release the version is 0.x (the owner's decision,
2026-11-28): the site has had no public use, so `minor` is the usual bump and nothing is
`major`. That release is 1.0.0, when the owner says so (issue #6 went out as 0.9.0,
2026-12-23).

## 9. Releasing (only on the owner's order)

A release is a push to `master` whose version has no tag yet. After the deploy, the deploy
workflow tags the commit `vX.Y.Z` and publishes a GitHub release with the version's
CHANGELOG section. Tags are created only by that workflow; never push one by hand. The one
exception: a past release the workflow cannot tag, because its commit holds other workflow
files than today's (the run warns about it), and cloud sessions cannot push tags. The owner
creates that release once in the browser, from a link to
`https://github.com/<owner>/<repo>/releases/new` with `tag`, `target` (the commit in
`scripts/release-history.json`), `title` and `body` (its CHANGELOG section) filled in, and
"Set as the latest release" unchecked.

**Before:** CI on `dev` is green; `## [Unreleased]` describes everything in
`git log origin/master..origin/dev`, plus any lines marked live without a version (if it
is empty there is nothing to release: say so); pick the bump by section 8 and tell the owner
which one and why.

**Release:**

```
npm run bump -- patch|minor|major     # version files + CHANGELOG section dated today
npm run check
git commit -am "Release vX.Y.Z"
git push origin HEAD:dev              # wait for CI on dev to pass
git push origin dev:master          # must fast-forward; if refused, stop and report
```

**After:** the deploy run passed every job; the releases page shows `vX.Y.Z` as latest; the
live interface shows `vX.Y.Z` (ask the owner if the session cannot reach it); tell the owner
the version, the release link, what is in it and what to check by hand.

**Without a version.** Docs, workflows and tooling reach `master` without a bump, on the
owner's order: fast-forward and skip `npm run bump`. If the owner wants a change users see to
go live without a version, mark its CHANGELOG line
`_(Live since YYYY-MM-DD, published without a version at the owner's request.)_`; it stays
under Unreleased until the next release, where `npm run bump` drops the mark. So the
CHANGELOG alone always tells what is live.

## 10. Something is wrong in production

- _Rollback first:_ the owner re-runs the deploy of the previous release from the Actions
  tab (or the host's rollback), from a phone.
- _Hotfix:_ fix on `dev` with a test that reproduces the bug, a `Fixed` line in the
  CHANGELOG, then ask the owner for a `patch` release.
- _Undo a release:_ `git revert` on `dev`, then a `patch` release. Never reset or
  force-push.

## 11. Dependency updates

Dependabot opens at most two grouped pull requests a month against `dev` (npm, GitHub
Actions). Security updates target the default branch: never merge them from GitHub; merge
into `dev` locally like any update. For each: read its changelog, merge into `dev`, run
`npm run check` and `npm run e2e`, push, note it in the CHANGELOG if users notice. An update
that breaks the build gets an `ignore` in `dependabot.yml` with the reason, and the owner is
told. Tools pinned to the cloud sessions' versions (Playwright) are never upgraded alone.

## 12. The documents

| File           | Holds                                                       |
| -------------- | ----------------------------------------------------------- |
| `CLAUDE.md`    | How work is done (this file)                                |
| `README.md`    | What it is, how to run it, the layout; links to open issues |
| `DESIGN.md`    | Rules, numbers and behaviour: what the product does and why |
| `CHANGELOG.md` | Every change users notice, by version                       |
| `SECURITY.md`  | What is stored, which hosts, threats and answers, settings  |

## 13. This project

- **Stack:** React, TypeScript (strict), Vite, CSS Modules, Vitest, Playwright for the
  browser test. Node 22 (`.nvmrc`). Runtime dependencies: React, `@dnd-kit` (dragging rows
  by pointer, touch and keyboard) and the Heebo, Karantina and Syne fonts.
- **Hosting:** GitHub Pages, deployed by `.github/workflows/deploy.yml` on every push to
  `master` (Settings → Pages → Source: GitHub Actions); the repository's name in
  `package.json` is the site's path. The old `gh-pages` branch is no longer used.
- **The server (in progress, issue #1):** a Cloudflare Worker, `worker/`, deployed by
  `.github/workflows/deploy-worker.yml` from `master` once the `CLOUDFLARE_API_TOKEN` and
  `CLOUDFLARE_ACCOUNT_ID` secrets exist (until then the job skips and passes). It follows
  the template's `SERVER.md`: `shared/` holds what the site and the Worker both use (limits,
  roles, secrets, names) and stays free of DOM and Worker APIs. What is still missing is
  listed in issue #1.
- **Commands:** `npm run dev` (local site), `npm run worker:dev` (the Worker locally), `npm run check` (types, lint, format, unit tests),
  `npm run build && npm run e2e` (browser test), `npm run bump -- patch|minor|major` (release).
- **Layout:** `src/domain/` the rules with no UI (scoring, data checks, games,
  statistics, addresses); `src/data/` the country catalogue, the players and one file per
  year in `editions/`; `src/state/` the account, the group on show and what this device keeps; `src/net/` the calls to the server; `src/screens/` one folder per
  screen; `src/stage/` the mirror ball behind every page; `src/picker/`, `src/ui/`, `src/layout/` shared pieces; `src/export/` sharing;
  `src/i18n/` strings; `src/styles/` tokens and the font; `public/flags/` the flags;
  `scripts/` version bump, CHANGELOG, release plan, the daily checks (`usage.ts`, `failures.ts`), `flags.ts`, and `ball.ts` with
  `brand.ts` for the brand files; `tests/e2e/` browser
  test; `.github/` workflows and Dependabot.
- **Data and how to update it:** a new year is a new file, `src/data/editions/<year>.json`:
  the host city, the date of the final, the finalists (catalogue ids), the result (or
  `null` until it is known) and each player's predicted order. A new player goes into
  `src/data/players.json`, a new country into `src/data/countries.json`, then `node scripts/flags.ts` draws its flag. `npm run check` validates every file against the rules in `parse.ts`.
  Adding a result or a year is a `patch` release.
- **Rules only this project has:**
  - The scoring rule is in `src/domain/scoring.ts` and `DESIGN.md`, section 3, and is
    tested against the real 2026 final. Changing it changes past tables: only on the
    owner's order, with a `Changed` line in the CHANGELOG.
  - A competition lives only in a group (issue #6, the owner's decision, 2026-11-28): people
    sign in with Google and join groups on the server; the repository's data is the archive,
    seeded into the server as a standard group.
  - A year is official (`DESIGN.md`, section 4, "The official year"): the site's admin enters it
    once and every group plays it as it is (issue #10, the owner's decision, 2026-12-23). A
    change to it never writes to anyone's predictions.
  - The Worker's main file, `worker/src/index.ts`, exports only the default handler: Cloudflare
    treats every named export of it as an entry point. The logic is in `worker/src/app.ts`,
    tested in plain Node with web-standard `Request` and `Response`, and tried in the real
    runtime with `npm run worker:dev` before a deploy.
  - The look is "the mirror ball" and the brand is Douze, both the owner's choice
    (`DESIGN.md`, section 2): do not redesign either unasked. No emoji in the interface:
    an icon from `src/ui/Icon.tsx`. A change to the mark goes into
    `scripts/ball.ts`, then `node scripts/brand.ts` redraws every brand file.
