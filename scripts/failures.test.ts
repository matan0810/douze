import { describe, expect, it } from 'vitest';
import { testDatabase } from '../worker/test/sqlite';
import { FAILURES, failureLine, fresh, reminder, type Told } from './failures';

const a = 'device · reveal · TypeError · 0.13.2 · 1:20';
const b = 'server · GET /groups/:id · Bad stored data';
const issue = (body: string, open = true, title = 'New failures, 2026-12-01'): Told => ({
  number: 40,
  title,
  body,
  open,
});

describe('new failures', () => {
  it('are told once, together, whether or not the issue was closed since', () => {
    const first = fresh([a, b, a], [], '2026-12-26');
    expect(first?.title).toBe('New failures, 2026-12-26');
    expect(first?.body.match(/^- /gm)).toHaveLength(2);
    for (const open of [true, false])
      expect(fresh([a, b], [issue(first?.body ?? '', open)], '2026-12-27')).toBeUndefined();
    expect(fresh([a, b], [issue(failureLine(a))], '2026-12-27')?.body).not.toContain('reveal');
  });

  it('open nothing when there are none', () => {
    expect(fresh([], [], '2026-12-26')).toBeUndefined();
  });

  it('leave the rest of a bad day to the next one', () => {
    const many = Array.from({ length: 30 }, (_, i) => `server · GET /x · kind ${i}.`);
    const first = fresh(many, [], '2026-12-26');
    expect(first?.body.match(/^- /gm)).toHaveLength(20);
    const second = fresh(many, [issue(first?.body ?? '')], '2026-12-27');
    expect(second?.body.match(/^- /gm)).toHaveLength(10);
  });

  it('are plain text in the issue: no mention, link or markup', () => {
    expect(failureLine('server · GET /`@someone` [x](y)\n# hi')).toBe(
      '`server · GET /someone xy hi`',
    );
  });
});

describe('the reminder', () => {
  it('lists what is still open, in January and in July, once', () => {
    const told = [issue('x')];
    expect(reminder(told, '2027-01-03')).toEqual({
      title: 'Failures not handled yet, 2027-01',
      body: '- #40',
    });
    expect(reminder(told, '2027-07-01')?.title).toBe('Failures not handled yet, 2027-07');
    expect(reminder(told, '2027-03-01')).toBeUndefined();
    const sent = issue('- #40', true, 'Failures not handled yet, 2027-01');
    expect(reminder([...told, sent], '2027-01-04')).toBeUndefined();
  });

  it('is not sent when all was handled, a past reminder left open included', () => {
    const old = issue('- #40', true, 'Failures not handled yet, 2027-01');
    expect(reminder([issue('x', false), old], '2027-07-01')).toBeUndefined();
  });
});

describe('a report a person wrote', () => {
  it('is told in public as its day alone: no words, screen, version or hour', () => {
    const db = testDatabase();
    const at = Date.UTC(2026, 11, 26, 14, 35);
    const add = db.raw.prepare(
      'INSERT INTO reports (id, words, screen, version, at) VALUES (?, ?, ?, ?, ?)',
    );
    add.run('one', 'my words', 'group', '0.14.0', at);
    add.run('two', 'more words', 'mine', '0.14.0', at + 60_000);
    const told = db.raw
      .prepare(FAILURES)
      .all()
      .map(({ what }) => what);
    expect(told).toEqual(['report · 2026-12-26']);
  });
});
