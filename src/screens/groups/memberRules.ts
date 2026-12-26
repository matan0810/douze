import { can } from '../../../shared/capabilities';
import type { GroupView, Member } from '../../../shared/groups';

/** Whether the viewer may name this member a manager, or take it back (the server checks too). */
export function mayManage(view: GroupView, m: Member): boolean {
  return can(view.me.role, 'admin.manage') && m.role !== 'owner' && !m.waiting;
}

/** Whether the viewer may offer this member the group. */
export function mayOffer(view: GroupView, m: Member): boolean {
  return can(view.me.role, 'group.handover') && m.role !== 'owner' && !m.waiting;
}

/** Whether the viewer may part this member from their name: free it, or take them out. */
export function mayPart(view: GroupView, m: Member): boolean {
  return (
    !m.waiting &&
    m.id !== view.me.id &&
    can(view.me.role, 'member.release') &&
    (m.role === 'member' || (m.role === 'admin' && view.me.role === 'owner'))
  );
}
