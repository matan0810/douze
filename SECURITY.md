# Security

What there is to protect, what the site stores and talks to, and how each threat is answered.
Update it whenever any of these change (CLAUDE.md, section 4).

## What the site stores on a device

| Key                             | What                                                      |
| ------------------------------- | --------------------------------------------------------- |
| `eurorank:language`             | The language chosen in the header                         |
| `eurorank:game:<year>`          | A final kept here before 0.9.0, until its person moves it |
| `eurorank:plan:<year>:<player>` | A plan in progress in planning mode, until it is saved    |
| `eurorank:session`              | The signed-in session: a token and the first name         |
| `eurorank:kept`                 | Years whose predictions the person chose to keep here     |
| `eurorank:group`                | The group on show, by its id                              |
| `eurorank:watched`              | The newest final whose ceremony was watched, per group    |
| `eurorank:sound`                | Whether the applause is heard                             |
| `eurorank:invites`              | Links kept before the server did, until handed to it      |

Every value read back is parsed and checked (`src/hooks/storage.ts`,
`src/domain/game.ts`, `parseStoredGame`; `src/domain/plan.ts`, `parsePlan`;
`src/state/invites.ts`, `parseInvites`), never cast: unknown countries and repeats are
dropped, a bad entry is ignored. The first site's keys (`eurorank_state_he_<year>`) are
read once, moved and removed.

## Hosts

The site talks to no host but its own, and the server's when the build has one
(`VITE_API_URL`, from the repository variable `API_URL`): only that origin is added to
`connect-src`, and only https (or this machine, for the browser test). Besides it, the
flags (`public/flags/`, drawn by `scripts/flags.ts` from the MIT-licensed `flag-icons`) and
the Heebo, Karantina and Syne fonts are part of the site. The first site loaded both from outside
hosts (Google Fonts, flagcdn.com); it no longer does. The Content Security Policy
(`vite.config.ts`) enforces it, and the browser test fails if any request goes anywhere
else. The one page it frames is the owner's privacy page, on the same origin
(`shared/privacyPage.ts`, `frame-src` with its full address), so that its words have one source;
it loads only when _Privacy_ is pressed. A new host needs a reason, a change to the policy and a line here.

## The server (issue #1)

The Worker `douze-api` (`worker/`, on Cloudflare; the standard is the template's `SERVER.md`)
keeps the groups in a D1 database (`worker/migrations/`): each group's name, its members'
names and roles, the invitation (its hash, and the secret itself encrypted), the log, its two choices for a year, its
members' predictions; the official years, the same for every group (their countries, stages,
when they close and results, a draft of the admin's, and a log of what was changed and when);
and the accounts, as set out below. No name from Google, no email and no internet address.

- **Who is who.** A Google account, by the owner's one method for every site (the template's
  `SERVER.md`, part 2, "Sign-in"). The Worker runs the authorization-code flow with PKCE and its
  own client secret, a Worker secret never in the repository: the site only navigates to
  `/auth/google?back=<path>`, then Google, then back to the Worker, then home with a one-time
  code (valid two minutes, once) that the site exchanges for a session (a 256-bit token, a
  year, sent as `Authorization: Bearer`, never a cookie). The state is single-use and expires
  in ten minutes; the id token's issuer, audience, expiry, nonce and verified email are
  checked; `back` must be a path of the site's own hash addresses, and the Worker redirects
  only to `SITE_URL`. No script from Google runs on the site, and the Content Security Policy
  does not change.
- **What is kept about a person.** An account is a keyed hash of Google's id
  (`hmac` in `shared/tokens.ts`, under the Worker's `ACCOUNT_PEPPER`), with when it was made and
  last used: no name, no email, no picture. Every hash
  of something about a person (session tokens, states, one-time codes, the internet address in
  a rate-limit counter) goes through the same keyed HMAC; a bare SHA-256 of an address or of
  Google's id could be found again by trying them. The pepper is made by the deploy once and
  never replaced; without it the Worker refuses to sign anyone in. The first name Google gives
  goes home in the session response, for this device's greeting, and waits two minutes in the
  one-time code, nowhere longer. A name typed in a group is the group's data. `GET /me` gives
  the account's code (12 characters of its keyed id) for telling the owner who it is.
- **Deleted on time and on request.** The Worker's schedule (every ten minutes) deletes
  expired sessions, unfinished sign-ins and codes, spent counters, and accounts nobody
  used for 8 years (`worker/src/idle.ts`; never the site's admin). A group such an account owned passes to
  an admin, or to another member who signed in, and with none is deleted. "Delete my account" (`DELETE /me`) removes the account, its sessions, the groups it
  is alone in and its place in others with its predictions; the owner of a group others are in
  must delete it first. The privacy page the owner's sites share (`https://matan0810.github.io/privacy.html`, repository `matan0810.github.io`) says all this to
  the person: a change to what is kept or for how long changes it too.
- **On the device.** `eurorank:session` holds the session token and the first name;
  `eurorank:invites` holds links from before the server kept them; nothing is added, and each is handed
  to the server and removed when a manager opens the group's page.
  A script on the same origin could use the session: the known limit below. Signing out, or a
  session the server no longer knows, clears it.
- **The invitation's secret** (`worker/src/invites.ts`, `seal.ts`; the owner, 2026-12-26) is kept encrypted,
  so that every manager can send the link again from any device. AES-GCM with a random nonce each
  time, under a key made for that group from the Worker secret `ACCOUNT_PEPPER`, which is not in the
  database: a copy of the database alone opens no group. It is answered to the group's managers only,
  is never logged, and a new link replaces it and ends the old one. What a presented secret is checked
  against is still its hash.
- **Who may do what.** One table of roles and actions, deny by default, checked before
  anything else in every handler (`shared/capabilities.ts`, `worker/src/auth.ts`).
- **The site's admin** (`worker/src/official.ts`) is one account: the one whose code
  (`GET /me`, shown in the settings) is in the Worker secret `ADMIN_ACCOUNT`. Without the
  secret, or with one that is not a code, there is no admin. The code is no key: knowing it opens
  nothing without that person's own Google sign-in. Every official endpoint checks it first, on
  every call; no one can be made admin from the site. The tables `stages`, `years` and `entries`
  hold the groups' years as they were in 0.9.0, unread, as a copy until a later migration.
- **The site as a whole** (`worker/src/admin.ts`, `site.ts`), for the admin alone: counts, with no name
  and no prediction; a message and the song on stage, which anyone may read at `GET /site`; pausing new
  groups or sign-in; and handing a group to a member named by their account code, so the admin is
  never shown who is in it. That is in the group's own log too. The server's own failures are
  counted by address shape and kind of error, with nothing about who met them, for a year.
- **The site's failures on people's devices** (`shared/deviceErrors.ts`, `POST /errors`) are counted
  for the admin for a year: the version, the screen, the kind (all from closed lists or exact forms)
  and the line and column in the published script. The error's words, the address, the device and the
  session are never sent. Anyone may report, since signing in can fail too: 20 an hour from one
  address, and at most 500 different failures kept.
- **Problem reports** (`shared/reports.ts`, `POST /reports`; the owner, after a privacy review, 2026-12-26):
  what a signed-in person wrote, up to 300 characters, with the screen, the version and the time, and
  no link to the account. Five a day: the counter is apart, under a keyed hash of the account, for 24
  hours. Read by the admin alone, deleted when marked handled and in any case after 90 days, 200 at most.
  Deleting an account changes nothing in them, since nothing says whose they are.
- **Counts of use** (`shared/usage.ts`, `POST /uses`): a device tells once a day that the site was opened, and
  that its person is signed in, with no session and nothing that says which device it is. The
  server keeps one sum a day for each, for 400 days, for the admin alone. The device remembers what it
  told today (`eurorank:counted`). Not counted: the admin, and a browser that sends Global Privacy
  Control or Do Not Track. 300 an hour from one address, 10,000 a day from everyone.
- **Every value checked.** Bodies are parsed against closed shapes, unknown fields refused
  (`shared/groups.ts`); names cleaned of control and direction characters, 1 to 30
  characters (`shared/names.ts`); ids and secrets by their exact form.
- **Predictions stay private until a stage closes.** The server answers a member's own
  prediction and only the list of who has finished; everyone's only once the stage's close
  time, by the server's clock, has passed (`worker/src/years.ts`). A prediction is refused
  once it has. A result is refused until its stage has closed.
- **Limits** (`shared/limits.ts`, `shared/config.ts`), counted in the database
  (`worker/src/rate.ts`): bodies 32 KiB; 40 members a group, ten groups an account; thirty sign-ins an hour from one address; five new
  groups a day from one address and 2000 in all; ten joins or wrong secrets an hour from
  one address; 60 writes a minute. The log keeps 1000 entries a group for a year.
- **Answers.** Deny by default: an unknown path is a plain 404, an unknown method a 405.
  CORS answers the site's own origins only (`ALLOWED_ORIGINS` in `wrangler.jsonc`). An
  unexpected error is a plain 500 that names nothing; the log has one line per request,
  with the address as its line in the closed list of addresses (`ROUTES`), never as it was sent; no
  internet address, header or body. Failures are counted by the same line. Every answer is `no-store`,
  `nosniff` and sent with no referrer.
- **The seeded archive group.** The archive (public data) is put in the database as a
  standard group once (`worker/seed/archive.sql`, which marks itself done), so a later deploy never
  puts back a person who deleted their account, or their predictions. Its owner's
  name waits for the Google account whose verified email is in the repository secret
  `ARCHIVE_OWNER_EMAIL`: only the SHA-256 of that email goes into the database (the email
  itself is in no file and no table), and it is deleted the first time that account signs in.
  Its invitation starts as a hash nobody knows, and the owner makes a link. A freed name can be
  claimed with the invitation, a freed admin is a player again.
- **Deploying.** The deploy token (`CLOUDFLARE_API_TOKEN`: an account token with Workers Editor, D1 Edit and Account Analytics Read), the
  account id, the Google client's id and secret and the admin's code are repository secrets, used only by `deploy-worker.yml`, which has
  read-only permissions and keeps no checkout token; it creates the database once and
  applies the migrations before the code that needs them.
- **Measuring.** `usage.yml` reads, once a day and with the same token, the number of groups, the
  database's size and the account's daily totals, and opens issues with those numbers alone. The
  daily totals need _Account Analytics: Read_ on the token; without it that part is left out.
  The same run reads the failures above and opens issues with those lines alone, stripped to plain
  text; the repository is public, and there is nothing of a person in them. Of a problem report it says only the day one
  came, never its words.

## Threats and what answers them

| Threat                             | Answer                                                                                                | Checked by                                                   |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Script injection (XSS)             | Text is rendered as React text; CSP allows only the site's own files; Trusted Types on                | e2e: CSP present, no violations                              |
| Tampered saved choices             | Parsed and checked; a bad value means the default                                                     | unit (`storage.test.ts`, `game.test.ts`, `games.test.ts`)    |
| A disguised download name          | ASCII names only, no path or direction characters                                                     | unit (`download.test.ts`), e2e                               |
| A compromised dependency           | Few runtime dependencies; `npm audit` blocks high advisories; no install scripts                      | CI                                                           |
| A compromised workflow step        | Read-only permissions by default; checkouts keep no token                                             | review                                                       |
| A forged release                   | Releases only from the deploy workflow; version, commit and date checked                              | unit (`changelog.test.ts`)                                   |
| A request the server should refuse | Deny by default; origin, size and method checked; errors name nothing                                 | unit (`worker/src/app.test.ts`), the real runtime            |
| A guessed or leaked secret         | 256-bit tokens, constant-time comparison; only hashes stored, and the invitation encrypted            | unit (`shared/server.test.ts`, `worker/src/invites.test.ts`) |
| A report that tells who wrote it   | No account, address or name is kept with it; the day's counter is apart and ends                      | unit (`worker/src/reports.test.ts`)                          |
| A role doing too much              | One table of capabilities, deny by default, walked cell by cell                                       | unit (`shared/server.test.ts`)                               |
| Seeing predictions before closing  | Others' predictions are left out of every answer until the close time has passed                      | unit (`worker/src/years.test.ts`), e2e                       |
| Changing a prediction after it     | The server refuses a prediction once its stage has closed, by its own clock                           | unit (`worker/src/years.test.ts`)                            |
| A deleted person coming back       | The archive's group is seeded once; a second run changes nothing                                      | unit (`worker/src/seed.test.ts`)                             |
| A manager rewriting predictions    | Moving in from a device only fills what is missing, never a name its person holds; it is logged       | unit (`worker/src/years.test.ts`)                            |
| Someone else changing the year     | Every official and admin endpoint refuses all but the admin's account, groups' own managers too       | unit (`worker/src/official.test.ts`, `admin.test.ts`), e2e   |
| A change losing predictions        | Official changes never write to predictions; each is fitted to the year when read                     | unit (`worker/src/official.test.ts`, `years.test.ts`)        |
| The admin learning who is where    | Numbers only; a group is handed over by a code its member gives                                       | unit (`worker/src/admin.test.ts`)                            |
| A flood of new people              | New groups and sign-in can be paused; the admin still gets in                                         | unit (`worker/src/admin.test.ts`, `google.test.ts`)          |
| Two people claiming one name       | The name is taken only while still free, in the same statement                                        | unit (`worker/src/members.test.ts`)                          |
| A stranger in a group              | An invitation secret; a new link ends the old; joins and wrong secrets capped                         | unit (`worker/src/groups.test.ts`), e2e                      |
| Taking someone's name              | A name an account holds is never offered or claimed; only a free name is claimed                      | unit (`worker/src/groups.test.ts`), e2e                      |
| A forged or replayed sign-in       | Single-use state; issuer, audience, expiry, nonce and verified email checked; return only to the site | unit (`worker/src/google.test.ts`)                           |
| A session token in an address      | Only a two-minute one-time code travels there; it becomes a session once, then is gone                | unit (`worker/src/google.test.ts`), e2e                      |
| Flooding the server                | Sizes, counts and rates capped in the database                                                        | unit (`worker/src/groups.test.ts`)                           |
| A secret left in the address bar   | The invitation address is replaced once joined; tokens never travel in an address                     | e2e                                                          |

## Known limits, accepted

- Devices do not sync: a plan in progress stays on its phone; what it saved is in the group.
- A manager can add someone who has not signed in: a nickname and nothing else. A manager takes it off the
  list while it has no predictions; with predictions, only deleting the group or the owner, by hand and on
  request, removes it.
- A player who leaves a group or is taken out, or whose account is deleted for being idle, leaves their name and
  predictions in it, so the group's history stays whole; only "Delete my account" removes them.
- A manager can add a missing prediction, for themselves or for a name nobody holds, also after a
  stage closed (a year played on one phone): the log shows it to the managers.
- Whoever holds the admin's session can close a stage or enter a wrong result in every group. The
  log shows it, a result can be corrected, and a closed stage cannot be opened again.
- A member is their Google account: whoever holds the session on a device, or a copy of the
  token from its storage, acts as that member until the session ends. A freed name can be
  claimed by anyone with the invitation, so the owner renews the link when it has gone too
  far. A person who loses access to their Google account loses their name in the groups.
- The email of the seeded group's owner is matched by its SHA-256, which an attacker who had the
  database could test guesses against: it is one address, deleted at the first sign-in.
- GitHub Pages sends no headers, so the policy is a `<meta>` tag and cannot forbid framing.
- Every Pages project of an account shares one origin (`<account>.github.io`), and with it
  `localStorage`. A custom domain gives the site an origin of its own.

## Repository settings

Set by the owner in the repository's settings on GitHub (README.md, "Starting a project"):
Dependabot alerts and security updates, secret scanning with push protection, CodeQL
default setup, a ruleset blocking force pushes and deletion on `master` and `dev`, and
read-only workflow permissions.

## Reporting

Open an issue on the repository, or tell the owner directly.
