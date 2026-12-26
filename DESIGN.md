# Douze: design

What the product does and why: the rules, the numbers and the behaviour. A change to any of
them is made here first (CLAUDE.md, section 4).

## 1. Scope

| In                                                    | Out                        |
| ----------------------------------------------------- | -------------------------- |
| The final and the semi-finals of each year, from 2026 | Jury and televote split    |
| Predictions of the full order, the result, the table  | Accounts, live data feeds  |
| Statistics of each final and of all the years         | Betting odds, outside data |
| Hebrew (RTL) and English                              | Other languages            |

The archive (`src/data/`) is what the repository says; everything else lives in
the group, on the server (issue #1, the template's `SERVER.md`). Links without a server were
tried in 0.2.0 and removed. A build without the server's address (`VITE_API_URL`) shows the
opening page only, and says that signing in is not set up.

## 2. Look

**The mirror ball** (chosen by the owner on 2026-12-23, after four rounds of rendered and
touchable options). The brand's own ball is the stage: one large ball of mirrors in a dark
arena takes on what is being talked about, its mirrors turning one by one to a country's flag
or a player's colours and initial, and its light fills the whole screen in those colours. It
answers a finger: it turns, throws sparks at a tap, and is pulled down into a drawer when
predicting. The players are the heroes, not the countries: each has a ball of their own, on
the podium, in the reveal and in the results. Before it: "the party" (a violet night with
game pieces, 2026-11-27), "a game show on velvet", and the first site's "light on velvet". It
is not to be redesigned without the owner asking.

Every page is built in it (issue #11). A page about someone or something opens on the ball
(`StagePage`): who or what it is about on the ball, its name large under it, and the details after;
on a wide screen the ball and its words stay in sight at the side while the details scroll. A page
of settings or text has no ball, only its name, large, in the light the ball left (`PageTitle`).

- **The stage** (`src/stage/`) is drawn on canvas, behind every page. A page gives the ball a place,
  an element of its own layout (`StageBall`), and something to show; the ball travels there
  from wherever it was. On a page without one it leaves, the light halves behind the words,
  and nothing is drawn until something changes, to spare the battery. While it only turns, it
  is drawn 30 times a second. With reduced motion it stands still and changes at once.
- **Nothing small is a mirror ball**: under about 40 px mirrors turn to noise. A small flag
  (`Flag`) and a small player (`Token`) are round and glossy instead, like a lens.
- **Dark only**: an exemption from the owner's standard (`CLAUDE.md`, section 13).
- **What can be pressed** glows softly under a mouse, like a mirror that catches the light, and gives way
  under a finger or a click at once: a little smaller and dimmer (`src/styles/global.css`, one rule for
  every button and link; a stronger answer of its own, as of a key that goes down, is added to it). Hover
  is only for a real mouse, so nothing stays lit after a tap. With reduced motion only the light changes.
- **A screen that throws** says so in its place and offers the way home; the bar stays, another
  screen gets its chance, and the admin hears of it (`src/ui/ErrorBoundary.tsx`).
- **Telling people apart, in a group of up to 40** (`marks.ts`): an initial and a colour. From
  the ninth person colours come round again, each with a second colour beside it; people who
  share an initial get two letters. Everything on the stage is designed for three people and
  for forty: the first three stand on the podium, the rest in a row that scrolls.

**The brand: Douze.** The name comes from "douze points", the twelve points, the phrase
everyone knows from the Eurovision scoreboard. It is written in Latin letters in both
languages (said דוּז), with the slogan **מי באמת מבין באירוויזיון?** (_Who really knows
Eurovision?_). Chosen by the owner on 2026-11-26, from four named directions and three ways
of joining the winning two.

- **The mark** is a mirror ball: the stage's disco ball and a crystal ball for predicting,
  in the sky's purples, pinks and gold, lit from the top left (`scripts/ball.ts`).
- **The wordmark** is _Douze_ in Syne 800 with the mirror ball for its O, always left to
  right: pink into the ball, purple out of it, then gold (`src/ui/Wordmark.tsx`, the
  `--brand-*` tokens). It is the name in the bar, in every state, and the title of the opening
  page, followed there by the slogan.
- **Its files** are drawn by `node scripts/brand.ts` and committed: the ball and the
  favicon (SVG), the home-screen icons (180, 192, 512 px) and the card a chat shows for the
  site's address (1200 × 630, JPEG to stay small). The same card for every address: there
  is no server to make one per page (issue #1).
- The tab is titled _Douze_ on the home page and _screen · final_ elsewhere, with no name
  beside Hebrew words (a Latin name there scrambles the tab's order; the ball icon says whose
  it is); the share image is headed by the wordmark. The repository and the address are
  `douze` since 2026-11-26 (first `euro-rank`; the old address no longer answers, and Pages
  cannot redirect it). The keys saved on devices keep the first name (`eurorank:…`).

- **Tokens and shared forms** are in `src/styles/global.css`: the night, the brand
  gradient and its hairline, the metals, the pieces, the closeness colours, the fonts, the
  radii; and the forms `stage-title`, `stage-cta`, `stage-chip`, `stage-hit`, `section-label`, `frame`, buttons (`btn-primary` for the one
  main action, `btn-line` for the rest, `btn-quiet` for a step back), `input`, `note`, and
  the entrances `rise`, `fade`, `land` and `slapped` (shared classes: an animation named
  inside a CSS Module is renamed locally and never runs). Components use them and their own
  CSS Modules, with logical properties.
- **Game pieces.** Each player has a colour (`shared/pieces.ts`), kept by the group: a new
  member gets the first one nobody there has. The archive's
  players name theirs in `players.json` (Matan pink, Adi cyan, Ori violet); a player added
  on a device takes the first one free in that final. Their token is a glossy ball in that colour
  with their initial; from the ninth person, in two (above). Their own ball, their card and what is
  chosen of theirs are lit in it.
- **Shapes.** Corners of 14 px (`--radius`), rows and cards 18 to 22 px, stickers and
  chips round (`--pill`). Buttons stand on a 4 px shadow and go down when pressed.
- **Colour.** Velvet black and ivory, the players' pieces, and the brand gradient (pink,
  violet, gold) for the wordmark and for what is chosen of several. The main action of a page is
  white; gold marks a hit, a real place and a score between two.
- **Closeness**, wherever a predicted place meets the actual one, in the brand's light:
  exact in gold, within 2 in pink, within 5 in violet, beyond in ash (`closeness.ts`, the
  `--exact`, `--near`, `--off`, `--far` tokens).
- **Type.** Karantina (`--font-stage`, bundled) for titles and names on the stage: tall and
  narrow, so a long name is still large on a phone; never for digits. Heebo (variable, bundled; the owner, 2026-12-24): plain and easy to read, regular for text and heavy
  (800) for titles, scores and big numbers (`--font`, `--font-display`, `--display-weight`).
  Syne for the wordmark only (its digits
  are unreadable small). Earlier: Noto Sans Hebrew, thin and narrow, for "light on velvet".
- **Titles**: a page's name in Karantina, and the headings of its parts in white, 800, at the reading
  start; nothing spaced or in small capitals.
- **Places** are plain numbers in the text face, 1, 2, 3, heavy where they are the point of the row.
- **Icons**: thin lines with square ends (`src/ui/Icon.tsx`). Flags are the only pictures
  in colour.
- **Stickers** of reward on the table (rules in section 4), slapped on at a tilt.
- **Motion**: the ball travels from place to place and its mirrors turn one by one; in the
  reveal the columns rise as the points come in, and the champion gets confetti in their own
  colours. Elsewhere content rises a few pixels
  into place. All of it stops with reduced motion: numbers appear at once.
- **Phones**: below 820 px the four screens are tabs at the foot of the screen, each an icon over
  its word, and the bar keeps the name, the group and the person. A scene of the reveal is one
  screen, from 320 × 568 up: the ball gives up its size before the words do (`Reveal.module.css`).

## 3. Scoring

For every country in the final, a prediction earns **10 points less one for each place it
is off**, never below zero. Placing the **winner exactly earns 15 more, the runner-up 10,
and third 5**. A final of 25 countries is worth at most 25 × 10 + 30 = **280**.

- Only a **complete** prediction is scored: every finalist, each exactly once.
- The table is ordered by points; a tie goes to more exact places, then to more places
  within one. Players still level share the rank. The rule is told where scoring is, and
  wherever a tie happened the table and the champion's scene say what settled it (`tieBreaks`).
- **Joker**, in a year whose settings switch it on: each player stars one country in their
  prediction, and its place points count twice (`JOKER_FACTOR`); its podium bonus does
  not. The most a prediction can earn rises by 10 (290 for 25 countries). 2026 has none.
- The rule lives in `src/domain/scoring.ts`; its tests include the real 2026 final
  (Matan 158, Adi 145, Ori 139).

**Semi-finals** (chosen by the owner on 2026-11-27). Each player picks the countries that
qualify (ten, or one fewer than the field if it is smaller) and one more in 11th place, a
reserve. Only the set counts, not the order: the semis' results are known before their
order is published.

- **2 points** for every pick that qualified, and **1 more** if the 11th place qualified.
  A semi of ten qualifiers is worth at most 21.
- A semi's own table shows these points only. The **season** adds the final and every
  semi, plus a **bonus of 5** for each perfect semi (all ten picks qualified); a stage a
  player did not predict counts nothing.
- A semi does not set the final's field: the host and the big five go straight to the
  final, so the final's countries and each semi's are set apart, on the year's settings. A
  country is in one semi at most.
- The rule lives in `src/domain/semis.ts` and `season.ts`; their tests use the real 2026
  semis (semi 1: Ori 18, Adi 15; semi 2: Ori 17, Matan 17; season: Matan 175, Ori 174,
  Adi 160).

## 4. Screens

**One world** (the owner, 2026-12-23): a person signs in, and
the whole site is their group.

- **Signed out** there is one opening page at every address but those of _How to play_ and _About_, with the sign-in button; nothing of
  the game shows. The ball opens as itself, turns to the country the device
  is in, by its time zone (asked of nobody and sent nowhere; `homeCountry.ts`), if it is one of the
  contest's, and then to every other country of the catalogue, in a new order each visit. Only an invitation and the way back from Google open without
  signing in. After signing in, the person is where they were headed.
- **Signed in, in no group**: opening a group, or asking for an invitation, at every address.
- **The bar**: the name; the group on show, whose menu holds all that is about groups: the others
  to move to (the choice is remembered on the device), its page and another group; four screens, _Home_, _My prediction_, _Results_ and
  _Statistics_; and the person's own circle, with what is theirs and the site's: how to play,
  the settings, the language, about, the site's management for its admin, and signing out (the
  owner, 2026-12-25). _All the years_ is in the
  year picker of each screen.
- **My prediction** (`#/mine`): the newest year the group on show plays.
- **Every viewing screen shows the group on show** (`src/state/shown.ts`): home, results,
  breakdown, semis, season, reveal, statistics, all the years, the countdown and the year picker.
  The group comes whole in one answer, turned into the same `Game` the rules already read
  (`groupGame`), and is asked for again after a change made here, on opening _Home_ or _My
  prediction_, and on coming back to the site. A failed refresh keeps what is on the screen.
  The results open on the newest year with a result, not on one still being predicted.
- **Home, in a group**: at the foot of the stage, what waits for the person (`myTurn.ts`): their
  prediction to start, finish or change; predictions closed and the result awaited; the final's
  countries, to be set once the semis are over; or the next year, not open yet (for the admin, with the way to open it). The final
  leads once its countries are known, and until then the semis, one after the other. Over it, the group's podium
  (`podium.ts`): after one final by its points, from the second on by titles, then by the average share
  of the maximum, each with the flags of the winners they won with, or without a title the
  highest place they reached; everyone after the third in a
  row; each leads to their breakdown. Before the first result, everyone stands together. The
  podium (the owner's choice, 2026-12-25) is three solid, joined steps with the places on them, each in a
  light of its player's colour (`PodiumStep.tsx`). Each player's ball turns at its own pace, whatever the
  big ball does. The podium takes all the height the stage has left, so nothing is
  empty between it and the card; a low window keeps the names and gives up the numbers. The
  countdown is with the card.
- **How to play** (`src/screens/guide/`; the owner, 2026-12-25): the evening in four steps, how
  scoring works and a tie is settled, and answers that open on a tap to what only some need (the
  joker, a semi, inviting). _Rules and scoring_ leads straight to the rules (`#/how-to-play/scoring`) from where
  they matter: home, one's own prediction and the results (`RulesLink`; the owner, 2026-12-26). **About** (`src/screens/about/`): what the site is, its version, privacy, and thanks; no list of what is new and no
  contact row (the owner, 2026-12-25). Both
  open to anyone, signed in or not, so a link to them can be sent.
- **Predicting on the stage, in the group** (`#/<year>/plan`): one's own, until the final
  closes. _My prediction_ opens on it while the final is still to be predicted, or was begun here;
  a prediction made another way, or a finished one, opens the year's page, with everyone's. While the group has no prediction of theirs, or just what the plan made (`followsPlan`),
  each step is saved there; one made another way changes only when the plan is saved in its
  place. Starting over never clears what was saved. The drawers themselves stay on the device.
- **Games on the device are offered for a move** (`deviceMove.ts`; the owner, 2026-12-23), on the
  home page and always on the group's page: each year changed on the device that the group plays, with
  predictions it lacks; a year it does not play waits on the device. A player moves their own, into stages still open; a manager moves everyone's, in
  closed ones too, and a name the group does not know waits for its person. The group's own
  predictions always win. Then the person chooses to keep the copy or delete it, told first
  whose predictions are only there.
- **Managing** (`#/group/<id>`; the owner, 2026-12-23): the group's one page, from what is needed most
  to what is needed least (2026-12-26): the name, with a pencil beside it for a manager; the
  invitation to send; the players, with who has still to sign in; the newest year with the group's own
  two choices in it (jokers, until the final closes, and the season table); the log; leaving or deleting.
  What may be done to a player is behind their _⋯_. A player sees the years and who is in.
- **The official year** (`#/admin`, `yearSetup.ts`, `shared/official.ts`; issue #10, the owner,
  2026-12-23): a year is entered once, by the site's _admin_, and is the same in every group: a
  group cannot differ from it. The admin is one account, the owner's.
  - **A form, on one page** (`#/admin/<year>`): the date of the final, the host and the running order;
    then **the year's countries**, one list that the semis and the final choose from (the owner,
    2026-12-24); then one switch, whether the semis are played: both or neither, a country in one of
    them only. It starts empty, or from the archive.
  - **The final waits for the semis.** While they are played, its countries cannot be chosen: whoever is
    in neither semi goes straight to it, and once both results are in the form fills it with
    them and with those who qualified, to be looked over and published.
  - **Draft, then published.** Saving keeps a draft no group sees; it may still lack its
    countries. The page then lists what publishing changes, and in how many groups. Published,
    it opens in every group by itself. With the semis' countries alone the
    year can open.
  - **Changes later** go the same way. A closed stage stays as it is; an open one keeps its
    closing time unless the date moves, and a date that would close it at once asks first. A
    prediction is never rewritten: it is fitted to the countries of the day when it is read
    (`fitEntry`), so a country taken off by mistake and put back brings its place back.
  - **On the night** the same page closes each stage in every group at once, and takes its
    result.
  - **A year that is over does not change** (the owner, 2026-12-24): once the final's result is in,
    no group's manager changes its choices, and its details, countries and dates take no draft and no
    publishing (`isYearOver`, checked by the server). Only a result can still be entered or corrected.
  - **What cannot be undone has one marked place** (the owner, 2026-12-24): a closed "dangerous
    actions" area on its page: deleting the account (the settings), deleting a group (the
    group's page), and correcting an entered result or taking a year back (the admin's year).
  - **Every question before an act** is the site's own window (`useAsk`; the owner, 2026-12-25), never the
    browser's alert: the button says the act, red for what cannot be undone or shows to others at once,
    and _Cancel_ has the focus. Deleting a group asks for its name.
  - **Deleting the account** follows the procedure all the owner's sites share (issue #14): a red
    button opens a window with what is deleted and what stays; _Cancel_ has the focus, and the red
    button waits for the word (_מחיקה_, _delete_; spaces around it and capitals do not matter).
    It is done at once; when it fails nothing is deleted, and the window says so and why.
  - A year published by mistake can be taken back while nobody has predicted it. The log lists
    what was done.
  - **Which years a group plays**: those still open when the group was made, and those it has
    something of. A final that was over before the group existed is not its history.
  - The year after next May's is offered from June (`comingYear`).
- **Taking the data home** (`src/export/`; the owner's choice of places, 2026-12-26): one year from a quiet
  line at the foot of its results, and every year of all the account's groups from the settings. A
  spreadsheet or JSON, made on the device: the tables, the predictions and the official results, by names.
  It holds what the site shows this person now, so a year whose ceremony waits has neither its final's
  end nor its season in the file.
- **The site's admin** (`#/admin`, `shared/site.ts`, `worker/src/admin.ts`; issue #10) also sees and
  steers the site as a whole, under the years:
  - **Numbers only**: groups, accounts, the groups predicting the newest published year, and its
    finished predictions by stage. Never a name, nor who is in which group.
  - **Visits** of the last 7 and 30 days, and how many were signed in (`shared/usage.ts`; the owner's
    standard, 2026-12-25): each device once a day, so a sum of days and not of people. The admin's own
    are left out, and so is a browser that asks not to be followed.
  - **A message to everyone**: one line of up to 120 characters at the top of every page but the
    ceremony and planning mode, for a day, 3, 7 or 30; English is optional. It goes by itself.
  - **Health**: the versions of the site and the server and when each was published, the size of the
    database, and the failures of the last year: the server's own, by address and kind, and the
    site's on people's devices, by screen, kind, version and place in the published script.
  - **Problem reports** (the owner, 2026-12-26): anyone signed in can write what went wrong, from the menu
    under their circle, in a window over the screen they are on, which goes along with the version. The
    admin reads them here and deletes each once handled. Nobody can be answered: nothing says who wrote.
  - **Failures come to the owner** (`scripts/failures.ts`): once a day a workflow opens one issue for the
    failures not told of before, and in January and in July another that lists the ones still open.
    A day on which someone wrote a report is told the same way, without the words. Closing an issue
    marks it handled. With no failures nothing is sent.
  - **Usage** is measured daily by a workflow (`scripts/usage.ts`), which opens an issue for each line
    crossed: 100, 250, 500, 1,000 and 1,500 groups, then every 100; and 50% and 80% of what is free
    (`shared/free.ts`) in requests, rows read and rows written a day, and in the database's size.
  - **When something goes wrong**, in the marked place: new groups or signing in can be stopped
    (whoever is signed in goes on, and the admin can always sign in), and a group that lost its
    owner is handed to a member, by the group's link and that member's account code; the old owner
    stays as a player.
- **On stage now** (issue #10): during the final the admin moves from song to song on the year's page,
  with one button, or a tap on any song. Planning mode shows that song on every phone, unless it has its
  place already or was skipped; otherwise the songs left behind come up. A song in hand is never pulled
  away. A phone asks every 30 seconds while a song is on and every two minutes before, only while it is
  looked at: about 120 requests an hour for each phone, of the server's free 100,000 a day. A song
  nobody moved on from ends after an hour, and the songs end when the final closes.
- **Two roles** in words: whoever opened the group and whoever they named are both _managers_,
  the rest _players_. Only the opener, or whoever the group passed to, names managers, renews the link and deletes the group;
  below they are the _owner_ and the _admins_, as the server calls them.

- **Results** (per final), read only. The champion's ball fills the stage, with their points;
  then my own place, the others in a row by rank, the way to the reveal, and the real order
  with what we had put for each country, an exact place as a hit. Three people stand beside the
  order: everyone in a group of three; in a larger one me, the champion, and whoever was chosen
  on their card, or else the next in line (`compared.ts`). A result is a
  fact, not something a device edits (the owner, 2026-11-28): it comes from the archive
  (`src/data/`), and, in a group, from the official year (above); a result saved on a
  device by an older release is ignored (`withArchiveResults`). There is no live mode, and no
  result without a group. Arrows of rank change on the night wait for a live data source
  (issue #3). The table can be shared as a picture (_Share the table_, `src/export/`;
  1080 px wide, in the page's language): the champion's own ball lighting it, their name and points,
  and everyone else under them, in two columns from the seventh on.
- **A player's card** opens from every place their ball or token leads to: their place and
  points, their words of praise, their stickers, their first ten with the hits marked, and,
  folded, the points country by country.
- **Praise** (`src/domain/praise.ts`), up to two for each player, and never none: first what
  nobody else did (second within 15 points of the champion, the most hits, the most of the real top
  ten, the closest on the winner, the most points from the last eight, the closest on Israel,
  the only hit on a country), and without any of these, their hits, their top ten or their
  share of the points.
- **Predicting on the stage**: a prediction built while watching. The songs come up in the running
  order (set in the year's details; without one, in the order of the field), each as the ball itself. It is pulled into one of
  four drawers, or sent there by a tap: _Winner?_, _Top ten_, _Middle_, _Bottom_, then into its
  place among the songs already in that drawer;
  the drawers, top to bottom, are the prediction, saved as it like any other and then
  dragged into shape. It judges the place a song will get, not how much one likes it (a
  ranking by liking is a separate idea, issue #4). A song missed while watching is
  skipped and comes back after the last one, marked as returning. The last song placed can be
  taken back; a plan in progress is kept on the device until it is saved (`plan.ts`).
- **The reveal** (per final, once there is a table; `src/domain/ceremony.ts`), reached from the
  results: a ceremony for the players, with the countries leading up to them.
  1. Everyone who plays, before anything is told, in the order of the group.
  2. The countries from the last to the second. Columns rise with the points so far, and never go down (`climb`; the owner, 2026-12-25): all three
     people in a group of three, the first three and me in a larger one (just the first four when
     I am among them), and everyone who hit the country is named.
  3. The winning country.
  4. The third, with a scene of their own (people level on a place share it), in a group of three
     or more.
  5. The two still in it, side by side and with nothing between them, and a button held until the
     light comes on. From a keyboard too.
  6. The champion.
  7. Everyone on the stage, and only now everyone after the third, each with their place, praise and
     points. Every ball leads to its card.

  **It goes on by itself** (`dwell`; the owner, 2026-12-24): a country after the tenth stays 1.2
  seconds, tenth to sixth 3.5, fifth and fourth 4.5, third 5.5, second 6.5, the winning country 8 and
  the third person 9. The main button fills with the time, goes on at once when tapped, and stands beside
  a pause; a skip leads to the first ten, and from there to the winning country. The opening, the
  two and the champion wait for a person. Whoever asked their device for less motion moves it all by hand.

  **The end stays open** (the owner, 2026-12-24): from the fifth country on (in a small final, its
  last fifth; `sealedFrom`) no total is shown and the live table stays as it was before it.

  A card opened before the champion shows only what was predicted, so nothing is given away.
  **Applause** is light on the ball and a sound (`applause.ts`; the owner's choice, 2026-12-24), on the
  device it is tapped on. It is of the moment: nothing is counted, sent or kept (the owner, 2026-12-25). The
  sound is a moment of a real recording of a small crowd, _Small Crowd Clapping 2_ by snakebarney
  (freesound.org, 138114), in the public domain (CC0), cut to five seconds. A button beside it silences it,
  and the device remembers.

  **On a wide screen** (from 1200 × 600, `WIDE` in `sizes.ts`; the owner's choice, 2026-12-23; what it
  says is in `src/domain/studio.ts`) the countries are a studio: beside the stage, the final's order with
  the places not told yet left empty, and the live table with each guess, what it gave, the total
  and who moved. It holds 20 rows (12 in a window under 740 pixels high), always with me; a group of up to 8 also sees its hits so far.
  Beside the winner stand those who believed in it, without points, which would tell the end. A person has the
  whole stage: the ball, the name, their first ten against the result, and four numbers. _Full screen_
  hides the bar and the footer (not offered where the browser has none, as on an iPhone); space, page down or
  the arrow of the reading direction do what the main button does.

- **The invitation** (`src/state/watched.ts`; the owner, 2026-12-23): the end of a final is not given
  away before its ceremony. Until the champion is shown on this device, or _Straight to the
  results_ is chosen, the results, the players' cards, the statistics and the season are an
  invitation to the ceremony; the home page invites to it, and its podium, all the years and the
  group's year leave that final out. Only the newest year waits, per group: once the next year opens, it is history.
  A new device asks once more.

- **The dress rehearsal** (`src/domain/rehearsal.ts`, the admin's alone; the owner, 2026-12-23, a whole
  year since 2026-12-24): a made-up group of 3 to 40 plays a year the group does not have, among the
  countries of the newest year in the archive, in the shape the server sends, so every screen runs as it will.
  - **The year goes step by step** (`STEPS`): the semis open, closed, their results in and the final
    open among whoever qualified, closed, and its result. A gold bar says where the year is, and its
    button does what the clock and the admin do in a real one. It can be of the final alone, or start
    right before the ceremony.
  - **One predicts for real**, by tapping, dragging or in planning mode; the others already did, and
    are seen once the stage closes. A stage left out gets a sample prediction.
  - It ends in a clear win (at least 5 points), a close one (1 or 2) or a tie, unless a prediction of
    one's own changes that; whoever predicts nothing stands in the middle of the table.
  - **Nothing is kept or sent.** It lives in memory, a plan in progress included, and answers the
    prediction screens in the server's place (`RehearsalProvider`). The address ends it: any page that is
    not one of the year's is the real group's (`isRehearsed`), and so does a reload. A gold
    pill in place of the group's name leads out; on the full screen there is no bar, as on the evening.

- **The year and its stages** (`YearBar`; the owner, 2026-12-26): over the ball, the year alone in one control,
  and beside it, in a year with semis, the stages in another: _Final · Semi 1 · Semi 2 · Season_. On a
  narrow phone they may take two lines. A semi says under its table whether its points count in a season
  table or it is a game of its own; the statistics of a year with semis carry the final's mark. The
  final is first among unequals: it stands by itself, in the stage's lettering and in gold, and
  the others follow it small and plain (`StageNav`).
- **Semi-final** (per year and semi): its champion on the ball, everyone after them in a row, and the
  semi's countries: who qualified and who stayed out, the most believed in first, each with whoever
  had named it (`believers`; me first, up to four and then a number), a gold _11_ on whoever
  had it in 11th place. A tap on a player opens their
  card: the ten and the eleventh, lit where they were right. The pick itself is made in _My
  prediction_ by tapping (the first ten taps go through, the next is 11th; a tap on a chosen
  country takes it back).
- **Season**: its champion on the ball, and a table of where the points came from: the final, each
  semi, the bonus and the total. A year whose season is off says so.
- **Statistics** (per final, once there is a result and a complete prediction). What was learned is
  told one thing at a time on the stage (_What else?_ goes on, and each can be asked for): the
  country, or the person, on the ball, a sentence, and for a country a line of all the places with
  everyone standing where they put it and a beam of light where it finished (`Rail`; `lanes.ts` keeps
  people from covering each other, so it reads with forty). Then the wall of countries, one
  person at a time, and the host and the big five:
  - _The surprise_ and _the letdown_: the countries that finished furthest above and below
    our average prediction.
  - _Wisdom of the crowd_: our average prediction, scored, and where it would have
    finished. Countries level on average keep the order of the field.
  - _The prophet_: who placed the winner highest.
  - _Agreement_ and _disagreement_: the smallest and largest spread of predicted places.
  - _What your prediction says about you_, one person at a time, me first (`profile.ts`): _top-ten
    hits_ (of the real top ten, how many were in theirs: 2026 Matan 9, Adi and Ori 8);
    _the biggest miss_ (Adi and Ori Lithuania, Matan Austria); _the bold call_, the place
    furthest from the group's average that came out closer than it (Matan's Germany: 23rd
    against our 18.3, and 23rd it was); and _top against bottom_, the average places off in
    the real top half and bottom half (Matan 3.25 at the top; Ori better at the bottom).
  - _What we learned about ourselves_: _taste twins_, the pair that predicted most alike
    and the pair furthest apart (Adi and Ori 2.6 places apart on average, Ori and Matan
    3.3); _the Israeli heart_, where each of us put Israel (`HOME`) against where it
    finished (2nd; we said 5, 5 and 7); _the host and the big five_, the countries in the
    final without a semi, each of us against the result (the United Kingdom last for all
    of us, and last; Austria, the host, 24th).
  - _Country by country_: a wall of flags in the real order, each with its _surprise_ (our average
    less its real place); a tap puts the flag on the ball, with everyone's places.
  - _Head to head_, with the person chosen: in how many countries each of the others was closer than
    them, in the order of the table, five and then the rest on a tap.
- **Stickers** (`src/domain/badges.ts`), on a player's card, at most two each, in this order: _Champion!_
  for first place; _So close!_ for second within 15 points of first; _N spot on_ for the
  most exact places (at least two); _Prophet_ for whoever put the winner highest. In 2026:
  Matan champion and prophet, Adi so close (13 behind), Ori 3 spot on. A semi's table
  gives the champion, _Perfect!_ for all ten qualifiers and _11th in_ when the reserve went
  through (at most two). In
  2026: semi 1 Ori champion, Adi 11th in; semi 2 Ori and Matan champions, both 11th in.
- **All the years**: whoever has the most titles on the ball; each final with its winner, the all-time table by titles, then
  average share of the maximum, then points, and the _rivalries_ of one person at a
  time, me first: in how many finals each finished above the other, like a fixture's score. The same person is joined across years by
  their archive id; players added on a device, by name.
- **Groups**: a group is the people who play together,
  each signed in with their own Google account, from any device (the template's `SERVER.md`,
  "Sign-in"; the site keeps no password, and the Worker keeps no name and no email, only a
  keyed hash of Google's id). The footer's _Privacy_, the one place it is, opens the privacy page the owner's sites share in a window (`PrivacyLink.tsx`); _Delete my account_ in
  the settings removes it (an owner of a group others are in deletes that first).
  _Sign in with Google_ is the first step of everything here: the site only sends the person
  to Google and back. _My groups_ lists the groups the account is in, on any device, and opens
  a new one with a name for it and one's own. Someone on their own is a group of one (issue #5): _On my
  own_ asks for their name alone, names the group after them and leads to predicting; friends can still be invited. The opener is its _owner_ and gets the group's
  invitation, a link with a secret; anyone with the link sees the group's name, signs in and is
  asked _Who are you?_: the names that nobody holds yet (the archive's players, someone who
  left) wait as game pieces, each with the years it has predictions from, and a tap and a yes
  take one; _I'm new here_ asks for a new name. A name an account holds is never offered, and
  someone already in the group goes straight to it. On
  the group's page: the members and their roles, the invitation (every manager
  can send or copy it, from any device; a new link ends the old one), and what each role may do:
  - the owner names and removes _admins_, renews the link and deletes the group, typing
    its name to confirm;
  - an admin _frees_ a player's name (a wrong claim: its person can claim it again), _takes_ a
    player _out_, _adds_ someone who has not signed in, by a nickname alone, and reads the _log_: who
    joined, claimed, left, was named, added, freed or taken out, and when. Only the owner frees another
    admin or takes them out;
  - every member can leave; the owner cannot, while the group is theirs. The name and its
    predictions stay in the group, free to claim again; so do those of someone taken out, also when they
    delete their account later, and of an account deleted for being idle. A name that never predicted is
    deleted. "Delete my account" removes the predictions in the groups the person is still in.
  - There is no handing over between members. The site's admin can hand a group whose owner is lost to a
    member, and that stays (the owner, 2026-12-26).
  - **An account nobody used for 8 years is deleted** (`IDLE_YEARS`, `worker/src/idle.ts`; the owner,
    2026-12-26), and the settings say so. Only the site's admin is not. A group it owned passes to an
    admin, the first who joined; with none, to a player signed in, at random; with nobody else signed in
    it is deleted.
  - The interface calls a player's name in a group a _nickname_ (כינוי), so that nobody is led to write
    their full name (the owner, 2026-12-26).

  Who may do what is one table (`shared/capabilities.ts`); the numbers (40 members, five
  groups a day from one address, names of up to 30 characters, …) are in
  `shared/limits.ts` and `shared/config.ts`.

- **A group's year** (`#/group/<id>/<year>`, `groupYear.ts`): an official year, as
  the group plays it. Every member enters their own
  prediction of each stage from their own phone, typing or tapping: the
  final's order (with a joker when the year has them) and each semi's ten and its eleventh.
  - **Open through the evening.** The point of the game is to rank while watching, so a
    prediction can change all through the show, until the results start to be read (the
    owner's rule, 2026-11-27). Then the admin closes the stage, in every group at once. If not,
    a stage closes by itself: the final at 00:30 the night after its date, a semi at 23:50
    on its evening (Tuesday and Thursday before the final), on the clock of the device it was
    entered on, which is Israel's; that is when the votes start to be read. The server's clock decides.
  - Until a stage closes, each member sees only their own prediction and who has finished
    (a finished final has every country placed; a semi, its qualifiers and a reserve).
    Once it closes, everyone sees everyone's.
  - **The official result** of a closed stage is entered by the admin: the final's whole
    order, a semi's qualifiers. It starts from the archive when it has the year with
    the same countries. It is a fact, entered once; correcting
    it is there for a mistake (the owner, 2026-11-28). With it,
    everyone's table appears, scored by the rules of section 3. A phone's own copy of the
    year never stands in for it.
  - **The archive is a group** (issue #6): the server seeds a standard group from the archive
    (`src/data/`, through `scripts/archiveSeed.ts` into `worker/seed/archive.sql`, applied
    once: a later deploy never puts back what someone deleted): its members are the archive's players, every
    archived year is closed with its result and everyone's prediction, and the owner is the
    archive's owner. It has no special mechanics. The owner's name is given to the Google
    account with the owner's email (a deploy secret, never in the repository, kept in the
    database only as a hash) the first time it signs in; the owner then sends the invitation like any group's, and each of the others
    signs in and picks their own name. The group then plays 2027 and beyond, with its history
    in place.
  - A stage's countries can change until it closes;
    each prediction keeps what still fits. After that they stay. There are up to 30
    official years.

## 5. Addresses

`#/` home, `#/<year>` results (`#/<year>/results`, once an edit address, opens the same),
`#/<year>/stats`, `#/<year>/semi-1`, `#/<year>/semi-2`,
`#/<year>/season`, `#/<year>/reveal`, `#/<year>/plan`, `#/<year>/player/<id>` a player's card over the results,
`#/history`, `#/how-to-play` (`/scoring` opens it on the rules), `#/about`, `#/groups`, `#/mine` one's own prediction, `#/group/<id>`, `#/group/<id>/<year>` and `#/group/<id>/<year>/semi-1` a group's year, `#/admin` and `#/admin/<year>` the official years and `#/admin/rehearsal` the dress rehearsal (home for anyone but the admin), `#/join/<id>/<secret>` an invitation (the
address is replaced by the group's page once joined, so the secret leaves the history). Unknown
addresses show home and are rewritten, and so does an unknown path under the site: Pages'
404 page is a copy of the site.

## 6. On the device

Nothing is entered on a device any more. A final kept on one before 0.9.0 is still read, so it can
be offered for a move (section 4), and stays until its person deletes it; one that matches the
archive is forgotten. What the first site saved is read once, moved to the new keys and removed.
Details in `SECURITY.md`.
