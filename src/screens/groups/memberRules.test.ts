import { describe, expect, it } from 'vitest';
import type { GroupView, Member } from '../../../shared/groups';
import { mayDrop, mayManage, mayPart } from './memberRules';

const person = (id: string, role: Member['role'], waiting?: true): Member => ({
  id,
  name: id,
  role,
  ...(waiting ? { waiting } : {}),
});
const owner = person('owner', 'owner');
const admin = person('admin', 'admin');
const player = person('player', 'member');
const absent = person('absent', 'member', true);
const members = [owner, admin, player, absent];
const seenBy = (me: Member): GroupView => ({ id: 'g', name: 'g', me, members });
const allowed = (me: Member, rule: typeof mayManage) =>
  members.filter((m) => rule(seenBy(me), m)).map((m) => m.id);

describe('what may be done to a member', () => {
  it('only the opener names managers, and never someone who has not joined', () => {
    expect(allowed(owner, mayManage)).toEqual(['admin', 'player']);
    expect(allowed(admin, mayManage)).toEqual([]);
    expect(allowed(player, mayManage)).toEqual([]);
  });

  it('a manager takes off the list whoever was only added, never a name with predictions', () => {
    const added: Member = { ...person('added', 'member', true), unused: true };
    for (const [me, may] of [
      [owner, true],
      [admin, true],
      [player, false],
    ] as const) {
      expect(mayDrop(seenBy(me), added)).toBe(may);
      expect(mayDrop(seenBy(me), absent)).toBe(false);
    }
  });

  it('a manager frees a held name or takes its person out, not their own, nor one nobody holds', () => {
    expect(allowed(owner, mayPart)).toEqual(['admin', 'player']);
    expect(allowed(admin, mayPart)).toEqual(['player']);
    expect(allowed(player, mayPart)).toEqual([]);
  });
});
