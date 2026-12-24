import { describe, expect, it } from 'vitest';
import { FREE } from '../shared/free';
import { crossed, groupLine, numberAt, untold } from './usage';

const quiet = { groups: 3, databaseBytes: 100_000 };
const titles = (usage: Parameters<typeof crossed>[0]) => crossed(usage).map((line) => line.title);

describe('the daily check of what is free', () => {
  it('says nothing of a small site', () => {
    expect(crossed(quiet)).toEqual([]);
    expect(crossed({ ...quiet, day: { requests: 900, rowsRead: 9, rowsWritten: 1 } })).toEqual([]);
  });

  it('tells of groups at each line, and past the last at every hundred', () => {
    const lines = [99, 100, 249, 250, 999, 1000, 1599, 1600, 1750].map(groupLine);
    expect(lines).toEqual([undefined, 100, 100, 250, 500, 1000, 1500, 1600, 1700]);
    expect(titles({ ...quiet, groups: 1020 })).toEqual(['Usage: 1,000 groups']);
  });

  it('tells of half the free plan, then of most of it, the highest line alone', () => {
    expect(titles({ ...quiet, databaseBytes: FREE.databaseBytes / 2 })).toEqual([
      'Usage: the database passed 50% of the free plan',
    ]);
    const day = { requests: 85_000, rowsRead: 2_500_000, rowsWritten: 10 };
    expect(titles({ ...quiet, day })).toEqual([
      'Usage: requests in a day passed 80% of the free plan',
      'Usage: rows read in a day passed 50% of the free plan',
    ]);
  });

  it('tells of growth once, and of a busy day again only after a month', () => {
    const lines = crossed({
      ...quiet,
      groups: 100,
      day: { requests: 60_000, rowsRead: 0, rowsWritten: 0 },
    });
    const day = 24 * 60 * 60 * 1000;
    const told = (age: number, open: boolean) =>
      lines.map(({ title }) => ({ title, open, createdAt: 1e12 - age * day }));
    expect(untold(lines, [], 1e12)).toEqual(lines);
    expect(untold(lines, told(2, false), 1e12)).toEqual([]);
    expect(untold(lines, told(40, true), 1e12)).toEqual([]);
    expect(untold(lines, told(40, false), 1e12).map((line) => line.once)).toEqual([false]);
  });

  it("finds a number in Cloudflare's answers, and nothing where there is none", () => {
    const answer = { result: [{ results: [{ n: 7 }] }] };
    expect(numberAt(answer, 'result', 'results', 'n')).toBe(7);
    expect(numberAt({ result: [] }, 'result', 'results', 'n')).toBeUndefined();
  });
});
