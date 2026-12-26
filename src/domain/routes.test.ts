import { describe, expect, it } from 'vitest';
import { groupInLink, parseRoute, routeHash, type Route } from './routes';

describe('addresses', () => {
  it.each<[string, Route]>([
    ['#/', { name: 'home' }],
    ['#/2026', { name: 'final', year: 2026, view: 'table' }],
    ['#/2026/stats', { name: 'final', year: 2026, view: 'stats' }],
    ['#/2026/semi-1', { name: 'final', year: 2026, view: 'semi-1' }],
    ['#/2026/semi-2', { name: 'final', year: 2026, view: 'semi-2' }],
    ['#/2026/season', { name: 'final', year: 2026, view: 'season' }],
    ['#/2026/reveal', { name: 'final', year: 2026, view: 'reveal' }],
    ['#/2026/plan', { name: 'final', year: 2026, view: 'plan' }],
    ['#/2026/player/matan', { name: 'player', year: 2026, id: 'matan' }],
    ['#/history', { name: 'history' }],
    ['#/how-to-play', { name: 'guide' }],
    ['#/how-to-play/scoring', { name: 'guide', at: 'scoring' }],
    ['#/about', { name: 'about' }],
  ])('%s round-trips', (hash, route) => {
    expect(parseRoute(hash)).toEqual(route);
    expect(routeHash(route)).toBe(hash);
  });

  it.each(['', '#', '#/nothing', '#/1999', '#/2026/player/<x>', '#/predict', '#/26'])(
    '%s falls back sensibly',
    (hash) => {
      const route = parseRoute(hash);
      expect(['home', 'final']).toContain(route.name);
    },
  );
});

describe('addresses from before 1.0.0', () => {
  it('lead somewhere: the pages that edited a device are gone', () => {
    for (const view of ['players', 'settings'])
      expect(parseRoute(`#/2026/${view}`)).toEqual({ name: 'final', year: 2026, view: 'table' });
    expect(parseRoute('#/new')).toEqual({ name: 'home' });
  });
});

describe('years before 2026', () => {
  it('have addresses of their own: the archive holds 2024 and 2025', () => {
    expect(parseRoute('#/2024')).toEqual({ name: 'final', year: 2024, view: 'table' });
    expect(parseRoute('#/2025/semi-1')).toEqual({ name: 'final', year: 2025, view: 'semi-1' });
    expect(routeHash({ name: 'final', year: 2024, view: 'stats' })).toBe('#/2024/stats');
  });

  it('start with the first contest, 1956, as the data checks do', () => {
    expect(parseRoute('#/1956').name).toBe('final');
    expect(parseRoute('#/1955').name).toBe('home');
  });
});

describe('the addresses of groups', () => {
  const id = 'abcdefghijklmnopqrstuv';
  const secret = 'a'.repeat(43);

  it('round-trip', () => {
    for (const route of [
      { name: 'groups' } as const,
      { name: 'group', id } as const,
      { name: 'join', id, secret } as const,
      { name: 'signedIn', code: secret } as const,
      { name: 'signedIn', code: 'failed' } as const,
      { name: 'groupYear', id, year: 2027, stage: 'final' } as const,
      { name: 'groupYear', id, year: 2027, stage: 'semi-2' } as const,
      { name: 'admin' } as const,
      { name: 'adminYear', year: 2027 } as const,
    ])
      expect(parseRoute(routeHash(route))).toEqual(route);
  });

  it('lead on from where a manager used to open a year, to the year itself', () => {
    expect(parseRoute(`#/group/${id}/2027/setup`)).toEqual({
      name: 'groupYear',
      id,
      year: 2027,
      stage: 'final',
    });
  });

  it('fall back to home with a malformed id or secret', () => {
    expect(parseRoute('#/group/short').name).toBe('home');
    expect(parseRoute(`#/join/${id}/short`).name).toBe('home');
    expect(parseRoute('#/signed-in/short').name).toBe('home');
    expect(parseRoute(`#/join/${id}/${secret}x`).name).toBe('home');
  });

  it("open a group's year on its final unless a stage is named, and the group without a year", () => {
    expect(parseRoute(`#/group/${id}/2027/semi-9`)).toMatchObject({ stage: 'final' });
    expect(parseRoute(`#/group/${id}/1900`)).toEqual({ name: 'group', id });
  });
});

describe('a pasted link to a group', () => {
  const id = 'AAAAAAAAAAAAAAAAAAAAAA';
  it('gives the group, from its page, one of its years, or its bare id', () => {
    for (const text of [
      `https://matan0810.github.io/douze/#/group/${id}`,
      ` https://matan0810.github.io/douze/#/group/${id}/2027 `,
      id,
    ])
      expect(groupInLink(text)).toBe(id);
    for (const text of ['', 'https://example.com', 'https://matan0810.github.io/douze/#/2027'])
      expect(groupInLink(text)).toBeUndefined();
  });
});
