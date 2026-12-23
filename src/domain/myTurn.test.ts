import { describe, expect, it } from 'vitest';
import type { GroupGames } from '../../shared/groups';
import type { StageView } from '../../shared/years';
import { myTurn } from './myTurn';

const me = { id: 'm'.repeat(22), name: 'עדי', role: 'member' as const };
const field = ['israel', 'italy', 'france'];
const group = (final: Partial<StageView> | null, year = 2027): GroupGames => ({
  group: { id: 'g'.repeat(22), name: 'החברים', me, members: [me] },
  years: final
    ? [
        {
          year,
          now: 0,
          info: null,
          stages: [
            {
              stage: 'final',
              countries: field,
              lockAt: 1,
              joker: false,
              locked: false,
              done: [],
              entries: [],
              result: null,
              ...final,
            },
          ],
        },
      ]
    : [],
});

describe('what waits for me', () => {
  it('is my prediction while the newest year is open, with how far it is', () => {
    expect(myTurn(group({}), 2026)).toEqual({ kind: 'predict', year: 2027, placed: 0, of: 3 });
    const entry = { order: ['israel', 'italy'], joker: null };
    expect(myTurn(group({ entries: [{ member: me.id, entry }] }), 2026)).toMatchObject({
      placed: 2,
    });
  });

  it('is the result once predictions close, then the next year', () => {
    expect(myTurn(group({ locked: true }), 2026)).toEqual({ kind: 'closed', year: 2027 });
    expect(myTurn(group({ locked: true, result: field }), 2026)).toEqual({
      kind: 'next',
      year: 2028,
    });
  });

  it('is this year in a group that has played none', () => {
    expect(myTurn(group(null), 2026)).toEqual({ kind: 'next', year: 2026 });
  });
});
