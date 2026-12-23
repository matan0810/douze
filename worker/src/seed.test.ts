import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseMe } from '../../shared/accounts';
import { parseGroupGames, parseJoined, parsePreview } from '../../shared/groups';
import { parseSession } from '../../shared/accounts';
import { hashToken, newToken } from '../../shared/tokens';
import { archive } from '../../src/domain/archive';
import { groupGame } from '../../src/domain/groupYear';
import { badges } from '../../src/domain/badges';
import { emptyGame, type Game } from '../../src/domain/game';
import { groupPieces } from '../../src/domain/pieces';
import { profiles } from '../../src/domain/profile';
import { seasonStandings } from '../../src/domain/season';
import { semiStandings } from '../../src/domain/semis';
import {
  careers,
  countryGrid,
  duelsOf,
  gameStandings,
  insights,
  rivalries,
} from '../../src/domain/stats';
import { baselineGame } from '../../src/state/games';
import {
  ARCHIVE_GROUP_ID,
  archiveSeedSql,
  OWNER_EMAIL_HASH_PLACEHOLDER,
} from '../../scripts/archiveSeed';
import { account, call, env, joinAs } from '../test/client';
import { codeOf, finish, ok, start, withGoogle } from '../test/google';

const root = new URL('../../', import.meta.url);
const read = (path: string) => JSON.parse(readFileSync(new URL(path, root), 'utf8'));
const generated = () =>
  archiveSeedSql(
    read('src/data/players.json'),
    readdirSync(new URL('src/data/editions/', root))
      .filter((f) => f.endsWith('.json'))
      .map((f) => read(`src/data/editions/${f}`)),
  );

const OWNER_EMAIL = 'matan@example.test';

/** What the deploy does: the owner's email goes into the committed SQL, which is applied. */
async function seeded() {
  env.DB.raw.exec(
    readFileSync(new URL('worker/seed/archive.sql', root), 'utf8').replace(
      OWNER_EMAIL_HASH_PLACEHOLDER,
      await hashToken(OWNER_EMAIL),
    ),
  );
}

/** The owner signs in with Google, as that email: the seeded owner's name is theirs. */
async function ownerSignsIn() {
  withGoogle();
  const { state, nonce } = await start();
  const back = await finish(state, (n) => ok(n, { email: OWNER_EMAIL }), nonce);
  const session = parseSession(
    await (await call('POST', '/auth/session', { body: { code: codeOf(back) } })).json(),
  );
  if (!session) throw new Error('not signed in');
  return session.token;
}

/** What the site shows from the archive today. */
const archived = archive.editions.map((e) => baselineGame(e.year, archive));

/** A game with each semi's picks in one order: the archive's files list them in none. */
const listed = (game: Game): Game => ({
  ...game,
  semis: game.semis.map((semi) => ({
    ...semi,
    predictions: [...semi.predictions].sort((a, b) => a.player.localeCompare(b.player)),
  })),
});

/** The seeded group as its owner's site reads it, its members by their archive ids. */
async function seededGames() {
  await seeded();
  const owner = await ownerSignsIn();
  const answer = await call('GET', `/groups/${ARCHIVE_GROUP_ID}/games`, { token: owner });
  const found = parseGroupGames(await answer.json());
  if (!found) throw new Error('the group does not parse');
  const { members } = found.group;
  const archiveId = (id: string) => {
    const name = members.find((m) => m.id === id)?.name;
    return archive.players.find((p) => p.name.he === name)?.id ?? id;
  };
  const plain = members.map(({ id, name, role, nameEn }) => ({
    id,
    name,
    role,
    ...(nameEn ? { nameEn } : {}),
  }));
  const games = found.years.map((year) => {
    const game = groupGame(year, plain);
    return {
      ...game,
      players: game.players.map((p) => ({ ...p, id: archiveId(p.id) })),
      semis: game.semis.map((semi) => ({
        ...semi,
        predictions: semi.predictions.map((p) => ({ ...p, player: archiveId(p.player) })),
      })),
    };
  });
  const pieces = Object.fromEntries(
    [...groupPieces(members, [])].map(([id, piece]) => [archiveId(id), piece]),
  );
  return { games, pieces };
}

describe('the archive seeded as a standard group', () => {
  it('is up to date with src/data (run `node scripts/seed-archive.ts` if not)', () => {
    expect(readFileSync(new URL('worker/seed/archive.sql', root), 'utf8')).toBe(generated());
  });

  it("gives the owner's name to the Google account with the owner's email, who invites the rest", async () => {
    await seeded();
    const owner = await ownerSignsIn();
    const mine = parseMe(await (await call('GET', '/me', { token: owner })).json());
    expect(mine?.groups.map((g) => [g.id, g.name, g.me.name, g.me.role])).toEqual([
      [ARCHIVE_GROUP_ID, 'החברים', 'מתן', 'owner'],
    ]);
    // Like any owner, they make the invitation link and send it.
    const renewed = await call('POST', `/groups/${ARCHIVE_GROUP_ID}/invite`, { token: owner });
    const { invite } = await renewed.json();
    const preview = parsePreview(
      await (await call('GET', `/groups/${ARCHIVE_GROUP_ID}/preview`, { invite })).json(),
    );
    expect(preview?.members.map((m) => [m.name, m.held]).sort()).toEqual(
      [
        ['אורי', false],
        ['מתן', true],
        ['עדי', false],
      ].sort(),
    );
    // Each of the others joins with their own Google account and picks their name.
    const ori = await joinAs(ARCHIVE_GROUP_ID, invite, 'אורי', true);
    expect(ori.status).toBe(201);
    expect(parseJoined(await ori.json())?.group.me.role).toBe('member');
    const wrong = await call('GET', `/groups/${ARCHIVE_GROUP_ID}/preview`, { invite: newToken() });
    expect(wrong.status).toBe(403);
  });

  it('is not anyone\u2019s until the owner signs in: no one else can get into it', async () => {
    await seeded();
    const stranger = await account();
    expect(
      (await call('GET', `/groups/${ARCHIVE_GROUP_ID}`, { token: stranger.token })).status,
    ).toBe(401);
  });

  /**
   * The promise behind moving the site's screens from the archive to the group (issue #6):
   * whatever a screen computes, it computes from these, and they are the same.
   */
  it('is the archive, year by year: every field, prediction, result, colour and name', async () => {
    const { games, pieces } = await seededGames();
    expect(games.map((g) => g.year)).toEqual([2026, 2025, 2024]);
    expect(games.map(listed)).toEqual(archived.map(listed));
    expect(pieces).toEqual(Object.fromEntries(archive.players.map((p) => [p.id, p.piece])));
  });

  it('gives every table, point and statistic the archive gives', async () => {
    const { games } = await seededGames();
    const all = (list: Game[]) => ({
      careers: careers(list),
      rivalries: rivalries(list),
      years: list.map((g) => ({
        final: gameStandings(g),
        semis: g.semis.map(semiStandings),
        season: seasonStandings(g),
        insights: insights(g),
        grid: countryGrid(g),
        duels: g.players.map((p) => duelsOf(g, p.id)),
        profiles: profiles(g),
        badges: badges(g),
      })),
    });
    expect(all(games)).toEqual(all(archived));
    // Not two empty answers: the 2026 table as everyone knows it.
    expect(gameStandings(games[0] ?? emptyGame(2026)).map((s) => [s.player, s.total])).toEqual([
      ['matan', 158],
      ['adi', 145],
      ['ori', 139],
    ]);
  });

  it('never puts back someone who deleted their account, or a prediction of theirs', async () => {
    await seeded();
    const owner = await ownerSignsIn();
    const { invite } = await (
      await call('POST', `/groups/${ARCHIVE_GROUP_ID}/invite`, { token: owner })
    ).json();
    const ori = await account();
    await joinAs(ARCHIVE_GROUP_ID, invite, 'אורי', true, ori.token);
    expect((await call('DELETE', '/me', { token: ori.token })).status).toBe(204);
    await seeded();
    const names = env.DB.raw.prepare('SELECT name FROM members ORDER BY joined_at').all();
    expect(names.map((row) => row.name)).toEqual(['עדי', 'מתן']);
  });

  it('fills in a group seeded before it had colours, English names and dates', async () => {
    await seeded();
    // As 0.8.1 left it: the same people and predictions, without what came later.
    env.DB.raw.exec(
      `UPDATE members SET name_en = NULL, piece = NULL, joined_at = ${Date.UTC(2026, 10, 28)};
       DELETE FROM seeded;`,
    );
    const { games } = await seededGames();
    expect(games.map(listed)).toEqual(archived.map(listed));
  });

  it('can be applied again without changing anything, and keeps the owner and the invitation', async () => {
    await seeded();
    const owner = await ownerSignsIn();
    const { invite } = await (
      await call('POST', `/groups/${ARCHIVE_GROUP_ID}/invite`, { token: owner })
    ).json();
    const count = () =>
      JSON.stringify(
        ['groups', 'members', 'official_stages', 'group_years', 'predictions'].map((t) =>
          env.DB.raw.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get(),
        ),
      );
    const before = count();
    await seeded();
    expect(count()).toBe(before);
    expect((await call('GET', `/groups/${ARCHIVE_GROUP_ID}/preview`, { invite })).status).toBe(200);
    expect((await call('GET', `/groups/${ARCHIVE_GROUP_ID}`, { token: owner })).status).toBe(200);
  });
});
