import { describe, expect, it } from 'vitest';
import { LIMITS } from '../../shared/config';
import { IDLE_ACCOUNT_MS } from '../../worker/src/cleanup';
import { PRIVACY, type PrivacyPage } from './privacy';

const texts = (page: PrivacyPage) => [
  page.summary,
  ...page.sections.flatMap((s) => [
    s.text ?? '',
    ...(s.table?.rows.flat() ?? []),
    ...(s.list ?? []),
  ]),
];

describe('the privacy page', () => {
  it('says the same in both languages: every section, row and item', () => {
    const shape = (page: PrivacyPage) =>
      page.sections.map((s) => [!!s.text, s.table?.rows.map((r) => r.length), s.list?.length]);
    expect(shape(PRIVACY.en)).toEqual(shape(PRIVACY.he));
  });

  it('promises the times the server keeps', () => {
    expect(IDLE_ACCOUNT_MS / 86_400_000 / 365).toBe(2);
    expect(LIMITS.auditDays).toBe(365);
    expect(LIMITS.auditEntries).toBe(1000);
    for (const page of Object.values(PRIVACY)) {
      const all = texts(page).join(' ');
      for (const time of ['24', '1,000']) expect(all).toContain(time);
    }
  });
});
