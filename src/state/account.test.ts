import { describe, expect, it } from 'vitest';
import { newId } from '../../shared/ids';
import { groupOnShow } from './account';

const group = (name: string) => ({
  id: newId(),
  name,
  me: { id: newId(), name: 'מתן', role: 'member' as const },
});

describe('the group on show', () => {
  const [a, b] = [group('א'), group('ב')];

  it('is the one chosen on this device', () => {
    expect(groupOnShow([a, b], b.id)).toBe(b);
  });

  it('is the first joined when none was chosen, or the chosen one was left', () => {
    expect(groupOnShow([a, b], null)).toBe(a);
    expect(groupOnShow([a, b], newId())).toBe(a);
  });

  it('is none for an account in no group', () => {
    expect(groupOnShow([], a.id)).toBeUndefined();
  });
});
