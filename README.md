# Douze

_Who really knows Eurovision?_ Douze (דוּז) is the Eurovision prediction game of our group
of friends. Each of us predicts the
order of the grand final; once the result is in, the site scores every prediction and keeps
the table, year after year. Hebrew and English.

Live at https://matan0810.github.io/douze.

## Commands

- `npm run dev`: the site with instant reload.
- `npm run check`: types, lint, format, unit tests. Must pass before any push.
- `npm run build && npm run e2e`: the browser test. It also builds its own copy with the
  server's address (`.env.e2e`, into `dist-e2e/`) and runs the Worker on this machine.
- `npm run worker:dev`: the Worker in the real Workers runtime, with a local database.
- `npm run bump -- patch|minor|major`: prepare a release.

## Layout

| Path                     | What                                                                                                                                    |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| `src/domain/`            | Scoring, data checks, games, statistics, addresses: no UI                                                                               |
| `shared/`                | What the site and the Worker both use: limits, roles, secrets, names (no DOM, no Worker APIs)                                           |
| `worker/`                | The Cloudflare Worker: `npm run worker:dev`, deployed by `deploy-worker.yml` (issue #1)                                                 |
| `src/data/`              | Countries, players, and one file per year in `editions/`                                                                                |
| `src/state/`             | The account, the group on show, and what this device keeps                                                                              |
| `src/net/`               | Calls to the server, each answer parsed                                                                                                 |
| `src/screens/`           | One folder per screen: home, results, semi, season, plan, reveal, stats, groups, groupYear, admin, …                                    |
| `src/picker/`            | Building a ranking: search, keyboard, drag                                                                                              |
| `src/stage/`             | The mirror ball behind every page, and the players' own balls                                                                           |
| `src/ui/`, `src/layout/` | Shared pieces: flags, dialog, titles, the bar                                                                                           |
| `src/export/`            | The table as an image, downloads                                                                                                        |
| `src/i18n/`              | Hebrew and English strings                                                                                                              |
| `src/styles/`            | Tokens and the shared forms of the look; the bundled font                                                                               |
| `public/flags/`          | A flag for every country (`node scripts/flags.ts` draws them)                                                                           |
| `public/brand/`          | The mirror ball, icons and the card (`node scripts/brand.ts`)                                                                           |
| `scripts/`               | Version bump, CHANGELOG helpers, release plan, flags, daily usage                                                                       |
| `tests/e2e/`             | Browser test (`smoke.mjs`), one file per flow in `steps/`: every screen, desktop and phone, both languages; `api.mjs` the Worker for it |
| `.github/workflows/`     | `checks.yml`, `ci.yml` (branches), `deploy.yml` (Pages), `deploy-worker.yml`, `usage.yml` (daily), `uptime.yml` (weekly)                |

## The server

The groups need the Worker (`worker/`, issue #1). `deploy-worker.yml` deploys it from
`master` once the repository has the secrets `CLOUDFLARE_API_TOKEN` (an account
API token named as the repository, with Workers: Editor, D1: Edit, and Account Analytics: Read
for the daily usage check) and `CLOUDFLARE_ACCOUNT_ID`; it creates
the database the first time and applies the migrations. The site learns the Worker's
address from the repository variable `API_URL` (Settings → Secrets and variables → Actions
→ Variables), read by `deploy.yml`'s build. Without it the site is built with no groups.

People sign in with Google, by the owner's one method for every site (the template's
`SERVER.md`, part 2, "Sign-in"). One-time setup, in the browser, once for the owner's sites (Pastpaper and OnAir have Google projects of their own):

1. A Google Cloud project for all of them (named for the owner's apps), whose consent screen
   (Google Auth Platform → Branding) shows that name, with only the basic scopes (openid, email,
   profile), published. The one home page and privacy page it asks for are the owner's
   central ones (the template's `SERVER.md`).
2. In it, **Clients → Create client** → _Web application_, named `Douze`, with the authorized
   redirect `https://douze-api.mey-apps.workers.dev/auth/google/callback`. Copy the client id
   and the client secret.
3. In this repository's **Settings → Secrets and variables → Actions → Secrets**:
   `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `ARCHIVE_OWNER_EMAIL` (the Google email of
   the archive group's owner). `CLOUDFLARE_API_TOKEN` is a Cloudflare _account_ token for this
   project alone (issue #9).

The site's admin, who enters each official year for every group (`#/admin`): the owner signs in on
the site, copies the _account code_ from their settings page into the repository secret
`ADMIN_ACCOUNT`, and runs **Actions → Deploy Worker → Run workflow**. The menu then has _Manage
the site_.

The deploy hands the Google pair to the Worker, makes its hashing key (`ACCOUNT_PEPPER`) the
first time and never replaces it, and seeds the archive group (2024 to 2026, our history): a
standard group whose owner's name goes to the account with that email when it first signs in.
The owner opens the group, makes the invitation link and sends it; each of us signs in and
picks our own name. After the archive changes, `npm run seed` rewrites
`worker/seed/archive.sql` (a test fails while it is stale). A database is seeded once: what
changes in the archive later does not reach a group already seeded.

How work is done: `CLAUDE.md`. Rules and numbers: `DESIGN.md`. Changes: `CHANGELOG.md`.
Security: `SECURITY.md`.

The flags are from [flag-icons](https://github.com/lipis/flag-icons) (MIT).
