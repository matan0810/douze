import { expect, it } from 'vitest';
import { LIMITS } from '../../shared/config';
import { IDLE_ACCOUNT_MS } from './cleanup';

it('keeps the times the privacy page promises (matan0810.github.io/privacy.html)', () => {
  expect(IDLE_ACCOUNT_MS / 86_400_000 / 365).toBe(2);
  expect(LIMITS.auditDays).toBe(365);
  expect(LIMITS.auditEntries).toBe(1000);
});
