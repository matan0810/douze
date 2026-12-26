# Changelog

All changes a visitor or the owner would notice are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/), and versions follow
[Semantic Versioning](https://semver.org/).

Versions below 1.0.0 are pre-release: the site has had no public use yet, and the first full
production release will be 1.0.0, when the owner says so. The first six releases were numbered 1.0.0 to
1.5.0 and renumbered 0.1.0 to 0.6.0 on 2026-11-28, at the owner's request, each at the commit
it was first released at.

Version 0.1.0 was never numbered at the time. It was reconstructed from the git history and
the deploy runs: the one state of `master` that reached the live site as a working site, on
2026-05-18, by a manual deploy to the old `gh-pages` branch.

## [Unreleased]

## [0.15.0] - 2026-12-26

### Added

- A manager can add someone who has not signed in, by a nickname alone. They choose it when they come in
  with the invitation.
- A manager can take a player out of the group. Their predictions stay in the tables.
- The settings say when an unused account is deleted.

### Changed

- An account is deleted after 8 years without use, not 24 months.
- A group whose owner's account was deleted that way passes to a manager, or with none to another player.
  Until now such an account was kept for good.
- A player's name in a group is called a nickname.

### Fixed

- When two people claimed one name at the same moment, the second took it from the first.

## [0.14.0] - 2026-12-26

### Added

- _How to play_: the evening in four steps, how scoring works, and answers about the joker, the
  semi-finals and inviting friends. How a tie is settled is with the scoring. Scoring moved there from the foot of the home page.
- _Download the data_: a year from the foot of its results, and every year of all your groups from the
  settings, as a spreadsheet for Excel or as JSON. The file is made on your device and holds only what the
  site shows you now; a final whose ceremony you have not watched is not given away.
- _Report a problem_, in the menu under your circle: a few words about what went wrong, sent with the screen
  and the version and with nothing that says who wrote them. The admin reads them and deletes each once
  handled; none is kept more than 90 days.
- _Rules and scoring_: one tap from home, your prediction and the results.
- A semi-final says whether its points count in a season table or it is a game of its own, and the
  statistics carry the final's mark.
- _About_: what the site is, its version, privacy, and thanks.
- The admin's _The site in numbers_ also has the visits of the last 7 and 30 days, each device once a day,
  with nothing of whose they are. A browser that asks not to be followed is not counted.
- A screen that fails says so and offers the way home, instead of a blank page.
- Once a week the site and its server are checked, and an issue is opened if one does not answer.

### Changed

- The year and its stages, above the results, are two clear controls: the year alone, and beside it the
  stages. The final comes first, by itself, large and in gold.
- Every manager of a group can send its invitation link, from any device. The link already sent goes on
  working.
- The group's page is in a better order: a pencil beside the name to change it, the invitation in a card at
  the top, then the players, the years, the log, and deleting at the end.
- Everything that can be pressed answers in one way: it glows under a mouse, and gives way under a finger
  at once. On a phone nothing stays lit after a tap.
- The menus are in order: a tap on the group's name holds all that is about groups, and your own circle holds
  how to play, the settings, the language, about and signing out.
- Each player's ball on the podium turns at its own pace, and no longer with the big ball. Dragging one
  does not show the browser's grey label of its address.
- The admin's _The site in numbers_ is one small card instead of six: the site in one line, and the
  year's finished predictions in the next, in the order of the evenings.
- The home page has a real podium: three solid steps with their places on them, a spotlight in each
  player's colour, and what waits for you right above its button, with no empty space between.
- Applause in the ceremony is light and sound on your own device. Nothing of it is counted, sent or kept.
- _Delete my account_ opens a window that says what is deleted and what stays, and deletes only after
  the word "delete" is typed. The button is red, and when deleting does not work the window says so
  and that nothing was deleted.
- _Privacy_ opens in a window over the site instead of leaving it, and appears once on a page.
- The ball on the opening page turns from its own colours to the flag of the country you are in, then
  goes through all the countries, in a new order every visit.
- Before an act that matters the site asks in a window of its own, not in the browser's alert: the button
  says what it does, _Cancel_ has the focus, and deleting a group waits for its name.
- In the reveal ceremony the players' columns only go up, and their balls keep one size.

### Security

- The invitation's secret is kept on the server encrypted, under a key that is not in the database, and is no
  longer kept on the device.
- The server's log and its list of failures hold an address only as its line in a closed list.

### Fixed

- The opening page's language button is called by the word written on it, for screen readers and voice
  control too.
- In the comparison of predictions with the result, numbers far from the real place were too faint to read.
- A stage that is over no longer says you have not entered a prediction _yet_, who has finished, or when
  it closed.
- In the ceremony on a tall, narrow computer window, the table beside the stage cut the points and hid
  the names.
- The ball in the name, and the flags, can no longer be dragged off the page as pictures.
- A dress rehearsal asked to end level sometimes ended with one champion, about once in 150.

## [0.13.2] - 2026-12-25

### Added

- When the site fails on someone's phone or computer, the admin sees it under _Health_: the screen, the kind
  of failure, the version and the place in the code. Never who, on what device, or what they wrote.
- A new failure, of the site or of the server, opens an issue the next day, and in January and in July another
  lists those not handled yet.

### Changed

- Failures are kept for a year, not 90 days.

## [0.13.1] - 2026-12-24

### Added

- Applause at the end of the ceremony is the whole group's: everyone sees the same count, and the
  ball lights up when others clap. Only totals are kept, never who clapped.
- Applause is heard, one's own and the others', with a button beside it that silences it on this device.
- Playing alone: opening a group offers _On my own_, which asks for a name and goes straight to predicting.

## [0.13.0] - 2026-12-24

### Added

- On the night the admin says which song is on stage, and planning mode moves to it on every phone.
- The admin can put one line at the top of the site for everyone, in Hebrew and English, until a set time.
- The admin's screen shows the site in numbers (groups, accounts, finished predictions; no names), the
  versions that run, the database's size and the server's failures.
- The admin can stop new groups or signing in for a while, and hand a group that lost its owner to
  another member.
- A daily check opens an issue when the site nears what is free: groups, requests, and the database.

### Changed

- The site's text and numbers are set in Heebo; titles on the stage stay in Karantina.
- Ten flags are drawn in their official shades (Australia, Estonia, France, Germany, Hungary, Ireland, Moldova,
  Norway, Romania, the United Kingdom).

### Fixed

- A semi-final's page marks who had a country in 11th place, with a gold 11 on their ball. Until now only
  the player's card said so.
- The button that saves a group's new name was grey.

## [0.12.0] - 2026-12-24

### Added

- An account settings page: who is signed in, the account code, signing out and deleting it.
- A group's managers can rename it.
- The dress rehearsal is a whole year: predictions for the semi-finals and the final (planning mode too),
  closing, results, the ceremony, the season and the statistics, moved on by one button.
- A tie is explained: the table and the champion's scene say what settled it, and the rule is with the scoring.
- The admin's year has one list of the countries taking part, and the semis and the final choose from it.

### Changed

- The reveal goes on by itself, slower towards the top, with a pause and a skip. Its end stays open: the
  points are hidden from the fifth country on, the last two stand together, and everyone else is
  shown only after the champion.
- The semis are both played or neither, with one switch, and the final's countries fill in by themselves
  once both semis have results.
- On the home page, whoever has not won yet is shown with their highest place.
- Deleting an account or a group, and correcting a result already entered, sit in one marked,
  closed "dangerous actions" area; a correction asks first.
- _Privacy_ leads to the privacy page the owner's sites share, which says what Douze keeps too; the
  site has no page of its own.

## [0.11.1] - 2026-12-23

### Fixed

- A year that is over can no longer be edited: once the final's result is in, the season table and
  the jokers stay as the group chose them, and the admin's page no longer offers its details.

## [0.11.0] - 2026-12-23

### Added

- Statistics, told one thing at a time: the country or the person on the ball, and a line showing where
  each of us put it and where it finished. A tap on any flag puts it on the ball.
- A semi's page shows, beside every country, who had said it would qualify, and a tap on a player opens
  their ten and their eleventh.
- A group's year, once closed, shows everyone's predictions one person at a time.

### Changed

- The mirror ball is on every page: the statistics, the semis, the season, all the years and the
  opening page open on it, and the group's pages, the admin's and the privacy page have its titles and
  its light. On a wide screen the ball stays beside the details.
- _What your prediction says about you_, _Head to head_ and the rivalries show one person at a time, chosen
  from everyone, so they work in a group of forty.
- The shared picture of the table has the champion's own ball, their name and points, and everyone else
  under them.
- The card a chat shows for the site's address is lit by the ball, with the slogan in the site's
  lettering.
- In Hebrew a prediction is called by one word everywhere: ניחוש.

### Fixed

- With reduced motion, the ball could keep showing the last person or flag after the page moved on.
- The question mark on the chat card was in another font.

## [0.10.0] - 2026-12-23

### Added

- _Manage the site_, for the site's admin: each Eurovision is entered once (date, host, countries,
  semis, running order), kept as a draft, and published to every group at once, after a list of
  what will change. The same page closes the predictions on the night and takes the results, for
  every group.
- The account's code, at the foot of the account's menu, for naming the admin.
- A new look on the home page, _My prediction_, the reveal and the results: one large mirror ball that takes on what is on the stage and lights
  the whole screen in its colours. A finger turns it, and a tap makes it throw sparks.
- The home page has the group's podium: every player a mirror ball of their own, by titles, with
  the flags of the winners they won with. In a large group, everyone after the third stands in a
  row. Each leads to their card.
- _My prediction_ opens on the stage: the ball is the song now playing, and it is pulled down, or
  sent by a tap, into one of four drawers.
- The reveal is a ceremony for the players: the countries one by one while the columns race, the
  winner, a moment for everyone, third and second place, and a button to hold until the light comes on
  over the champion. It works for three people and for forty.
- The reveal on a computer or a television: around the stage, the countries told so far and everyone's
  points as the table changes, then each of the first three on the whole screen with their first ten
  in numbers. It can fill the screen, and the space bar, an arrow or a presenter's remote goes on.
- A dress rehearsal, for the site's admin: the whole evening (the invitation, the reveal, the results
  and the cards) with 3 to 40 made-up players and a clear, close or tied end. Nothing of it is kept
  or sent.
- An invitation to the reveal: once a result is in, nothing says who won until the ceremony was
  watched on this device, or skipped.
- A card for each player: a good word about their prediction, their first ten with the hits marked,
  and the points country by country. During the reveal it gives nothing away.
- The results compare the real order with me, the champion and any player I choose.

### Changed

- The results open on the champion, with everyone else in a row by rank, in place of the table.
  The shared picture is still the full table.
- Flags and players' tokens are round and glossy. In a group of more than eight, colours come in
  pairs, and people who share an initial are written with two letters.
- The home page shows the podium in place of the last table, which is in the results.
- A year opens by itself in every group. A group's managers no longer open years, close
  predictions or enter results; they choose jokers and the season table, on the group's page.
- A country taken out of a year and put back returns to its place in everyone's prediction.
- Predictions kept on a device are offered for a move only into years the group plays.

### Fixed

- _All the years_ fits the narrowest phones in English.

## [0.9.0] - 2026-12-23

### Added

- The group and the person are in the bar on every page: the group's name (with several, a tap
  switches between them) and the person's circle, with a menu for managing the group, another
  group, the language, signing out and deleting the account.
- _My prediction_, one tap away: the newest year the group plays.
- The home page opens with what waits for you (predict, finish, wait for the result, or open the
  next year), above the group's last table.
- Planning mode in the group, from _My prediction_: with nothing saved yet, every step is saved
  as your prediction as you go; a prediction you already have stays until you save the plan.
- Predictions kept on a device are offered for a move into the group: a player moves their own, a
  manager everyone's. What the group has never changes, and the copy on the device is deleted
  only if you say so.
- One page to manage the group: the invitation to send, the year's details and results, opening the
  next year, and the players, with who has not signed in yet.
- Opening a year is one form, from any phone: the date, the host, the countries, the semis, the
  running order, jokers and the season table. It can be changed later; predictions already entered
  stay, and a closed stage does not change.
- A group keeps each person's colour, and each year's host, final date, running order and season
  table, so every phone shows the same.

### Changed

- Signed out, the site is one opening page with the sign-in button; the past years are for those
  in a group.
- On phones the screens are four tabs at the foot of the screen, with their words. _All the
  years_ moved into the year picker.
- Joining is one question, _Who are you?_: tap your name, shown with the years it has predictions
  from, or say you are new. The invitation opened again leads straight to the group.
- Results, the breakdown, the semis, the season, the reveal, the statistics, _All the years_ and
  the countdown show the group's own years, on every phone. The tables of 2024 to 2026 are the
  same to the point.
- Two roles in words, manager and player; only whoever opened the group can delete it.

### Removed

- The game on the device: the players page, the year's settings and a new final outside a group.
  Everything is entered in the group. What a device already holds is not deleted: it is offered
  for a move. The old addresses open the year's results.

### Fixed

- Before the first year of a new group is opened, the home page offers the coming Eurovision, not
  one that is already over.
- Someone who deleted their account in the archive's group would have been put back in it, with
  their predictions, by the next deploy of the server. The archive is now seeded once.

## [0.8.1] - 2026-12-23

### Fixed

- Leaving a group, or an account deleted after 24 idle months, no longer deletes the person's
  past predictions: the name and its history stay in the group, and can be claimed again with
  an invitation. Only "Delete my account" removes them.

## [0.8.0] - 2026-12-23

### Added

- Sign in with Google: people are their Google accounts, on any device, instead of phones.
  Your groups follow you; to join one you sign in, then pick your name (or claim the one the
  group already has for you). No password is kept, nothing from Google runs on the site, and
  the server keeps no name and no email, only a keyed hash of Google's id.
- A privacy page (in the footer) saying what is kept, for how long and how to delete it, and
  "Delete my account" on the groups page. The server deletes expired sign-ins, sessions and
  counters every ten minutes, and an account unused for 24 months.
- The archive as a group: the server seeds a standard group with 2024 to 2026, every
  prediction and result in place, applied on deploy. Its owner is the Google account with the
  owner's email, who makes the invitation link; the others sign in and take their own names;
  the group then plays 2027 and beyond.

### Changed

- Groups made before sign-in (on phones, with no account) are no longer reachable: open a new
  group. An admin now _frees_ a name (a wrong claim) instead of signing a phone out.

## [0.7.0] - 2026-11-28

### Removed

- Editing the official result outside a group: live mode, the edit and reset buttons, and
  marking who qualified from a semi. A result is a fact: it comes from the archive, or, in
  a group, from a manager. A result saved on a phone by an older version is ignored, and
  the archive's takes its place.

## [0.6.0] - 2026-11-27

### Added

- Predictions from every phone, in a group: a manager publishes a year from the group's
  page (its countries, semis and jokers as on their phone, and the date of the final), and
  everyone enters their own final and semi picks from their own phone. Predictions stay
  open through the show, until the results start to be read: then a manager closes them
  (or the stage closes by itself after the show). Until then each sees only their own and
  who has finished; after, everyone's.
- The official result in a group: once a stage has closed, a manager enters it (starting
  from their phone's copy when it has one), and everyone's table appears. Only managers
  can enter or correct it.

### Fixed

- When two phones took over the same name at the same moment, the newer one could be
  signed out instead of the older.

## [0.5.0] - 2026-11-27

### Added

- Groups, the first part of the server (issue #1): open a group from your phone and send
  its link; friends join from theirs with a name, or take their name back from a new
  phone. The opener names admins, renews the link and can delete the group; admins
  release a player's phones and read the group's log; anyone can leave. No account: each
  phone is its member. Shown only once the server is deployed and its address set.
- The server behind it: a Cloudflare Worker with a database, roles checked against one
  table, secrets kept only as hashes, and limits on everything; deployed from `master`
  once the Cloudflare secrets exist.
- The 2024 and 2025 finals, from the group's own messages: everyone's prediction of the
  final, Matan's picks for semi-final 1 of 2024, and the picks for both semi-finals of 2025
  (Ori and Matan for the first, Ori for the second), with the official results of the finals
  and of the semi-finals. 2024: Ori 174, Adi 149, Matan 128. 2025: Ori 149, Matan 143. Ori
  has won two titles, Matan one. Neither year has a season table, since not everyone
  predicted every stage.

### Fixed

- Years before 2026 had no address of their own and fell back to the home page. A year now
  opens at its own address, back to the first contest in 1956.
- On an Android home screen the icon was the mirror ball on a white plate. It now fills the
  icon, on its night sky, whatever shape the phone cuts it to.

### Changed

- The browser tab is titled _Douze_ on the home page and by the page and the year elsewhere,
  so the Latin name no longer scrambles the order of the Hebrew words.

## [0.4.0] - 2026-11-27

### Added

- The semi-finals: each player picks the ten countries that go through and one more in
  11th place; 2 points for every pick that qualified and 1 more if the 11th did. Each semi
  has its own table, where every pick shows lit or faded by whether it went through.
- The season table: the final and the semi-finals added up, with a 5-point bonus for a
  perfect semi-final.
- The 2026 semi-finals: who qualified, and the picks known so far (Ori in both, Adi in the
  first, Matan in the second).
- New statistics of the final: a card per player (top-ten hits, the biggest miss, the
  bold call, top against bottom), taste twins, the Israeli heart, the host and the big
  five, and each country's surprise and who was closest to it.
- Rivalries on the all-years page: for every pair of us, who finished above whom, final by
  final.
- Planning mode: build a prediction while watching. Each song, in the running order,
  goes into a drawer (could win, top ten, middle, bottom) and then into its place there;
  the drawers become the prediction. A song missed while watching can be skipped and comes
  back at the end. A plan in progress survives a reload.
- The reveal ceremony: the table told from the last place to the first, one tap at a
  time, with a drum roll before the first place and _Douze points!_ for the champion.
- Stickers on the semi-final and season tables: the champion, _Perfect!_ for all ten
  qualifiers, and _11th in_ when the 11th place went through too.
- A countdown on the home page to the next final whose date is set.
- Jokers, switched on in a year's settings: each player stars one country in their
  prediction of the final, and the points for its place count twice.
- Hungary and Bosnia and Herzegovina join the countries to choose from: every country of
  the last ten contests but Russia and Belarus is there for a new season.
- Each year knows its host country (2026: Austria), set in the year's settings.
- A settings page for each year: the countries of the final and of each semi-final, set
  separately, since the host and the big five go straight to the final; the number of
  semi-finals; whether they add up to a season table (off for 2026, where not everyone
  predicted every stage); the date of the final and its running order; and the way back to
  the archive.

### Changed

- A new look, "the party": the night is lit like the arena on the evening of the final,
  violet with pink and blue light pouring in, and every player's card is filled with their
  colour and stands on it like a game piece, on every screen and in the picture of the
  table.
- The button that downloads the table as a picture is now called _Share the table_.
- Douze feels like a game: every player has a colour and a token of their own, on every
  screen and in the image of the table; rounded shapes and a rounded, heavy typeface
  (Rubik); buttons that press like keys; and stickers of reward on the table: _Champion!_,
  _So close!_, the most exact places, and the _Prophet_ who put the winner highest.
- The table lands like a scoreboard on the night: from the last place to the first, the
  points counting up, the stickers slapped on, and a burst of the mirror ball's facets for
  the winner. All of it stays still for anyone who asked their device for less motion.
- The home page wears the final's facts as stickers around the name.

## [0.3.0] - 2026-11-27

A new name, a new address: the site is Douze, at https://matan0810.github.io/douze. Breaking
the old address would make this a major version; the owner chose a minor one, since the
site had not been in real use yet.

### Changed

- A new look, "light on velvet", made for Douze: a velvet night whose only colour is the
  light of the mirror ball. Hairlines instead of boxes and sharp corners; thin, large titles
  under a spaced English line; the table as a scoreboard, with large numerals for the places
  (the first three in gold, silver and bronze) and thin, large points, the leader's in the
  ball's light; line icons instead of emoji; square reflections of the ball and a spotlight
  instead of stars.
- A new typeface, Noto Sans Hebrew: thin and narrow for titles and scores, regular for
  text.
- How close each prediction was is shown in gold, pink, violet and ash instead of green,
  yellow, orange and red, in the breakdown and in the country-by-country table, which is
  now a mosaic of squares.
- The image of the table is drawn in the new look.
- A new name and brand: **Douze**, after the twelve points, with the slogan "מי באמת מבין
  באירוויזיון?". The name is written with a mirror ball for its O, in the bar and as the
  title of the home page, in both languages and on every screen size.
- The mirror ball is the icon of the tab and of the home screen, and heads the image of the
  table.
- A link to the site shows a card with the name and the slogan in chats.
- The site's address is now https://matan0810.github.io/douze. The old address
  (`/euro-rank`) no longer works, and with it the first site's paths `/players` and
  `/results`; what each device saved is kept.

### Removed

- Predictions and groups sent by link, and the "my prediction" page: without a server
  nothing synced, so sharing between phones will come back with one (issue #1).

### Fixed

- On small phones (360 pixels wide and less) the bar no longer cuts off the language switch:
  the name stays and leads home, and the separate home link steps aside.

## [0.2.0] - 2026-11-26

The second generation of the site, rebuilt on the method and tools of the project template,
in the look of the first.

### Added

- Predictions by link: each friend orders the countries on their own phone and sends a
  link; whoever runs the group adds it in one tap.
- A link to the whole group: everyone opens the same table on their own phone.
- Live mode on the night: drag the countries as the votes come in, and the table follows
  at once.
- The leaderboard as an image to share, in Hebrew or English.
- Statistics for every final: the surprise, the letdown, the wisdom of the crowd, the
  prophet, where we agreed and where we argued, every prediction country by country, and
  head to head between every two players.
- All the years: the winner of each final and the all-time table.
- A new final from a catalogue of 41 countries, for 2027 and on.
- English, with the whole page turning left to right; the language follows the browser
  and can be switched in the header.
- Every screen and every player's breakdown has its own address, to share and to reload.
- The last final's winner on the home page, and the version at the foot of every page.

### Changed

- The countries of a final are chosen from the catalogue, with their flags, instead of
  typed in with an emoji.
- Typing a country's name finds names that start with it first; the picker works with the
  keyboard, and its rows can be moved with the arrow keys as well as dragged.
- A tie on points goes to more exact places, then to more places within one.
- On phones the bar shows the emoji of each screen, and the results page shows the table
  first.
- Faster: less to download than before, the flags are small pictures, and the font is part
  of the site.
- Changes made on a device stay apart from the site's archive, and can be dropped to go
  back to it.

### Fixed

- The old addresses `/euro-rank/players` and `/euro-rank/results` open their screens
  instead of an error page.
- The bonus tile on the home page is gold, as intended.

### Security

- A Content Security Policy: the page runs and loads only its own files, with no inline
  script, and Trusted Types refuse any HTML written from a string.
- No outside host at all: the fonts and flags are no longer loaded from Google Fonts and
  flagcdn.com.
- Saved data and received links are checked strictly; a tampered value is ignored.
- No dependency runs code when it is installed, and CI leaves no token on disk.

## [0.1.0] - 2026-05-18

The first site: published after the 2026 final, with its result in it.

### Added

- Players and their predicted order of the final: a country typed by its name in Hebrew or
  English goes into the next place, and rows are reordered by dragging.
- The countries of the final, with their flags, added or removed by hand.
- The official result, and a leaderboard: 10 points per country less one per place off,
  and 15, 10 and 5 for the exact first three; each player's points country by country.
- The 2026 final: its 25 countries, the predictions of Adi, Ori and Matan, and the result.
- A Hebrew interface, right to left, on a night sky with stars.

Before this release the site was a prototype, built on 16 and 17 May 2026, first in
English and then in Hebrew. On 17 May GitHub Pages published the repository's source as it
was, unbuilt, which showed an empty page; the deploy that worked came on 18 May.
