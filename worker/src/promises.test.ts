import { expect, it } from 'vitest';
import { IDLE_YEARS, LIMITS } from '../../shared/config';
import { IDLE_ACCOUNT_MS } from './idle';

it('keeps the times the privacy page promises (matan0810.github.io/privacy.html)', () => {
  expect(IDLE_YEARS).toBe(8);
  expect(IDLE_ACCOUNT_MS / 86_400_000 / 365.25).toBe(IDLE_YEARS);
  expect(LIMITS.auditDays).toBe(365);
  expect(LIMITS.auditEntries).toBe(1000);
});
