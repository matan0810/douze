import { can } from '../../../shared/capabilities';
import type { GroupView, Member } from '../../../shared/groups';

/** Whether the viewer may name this member a manager, or take it back (the server checks too). */
export function mayManage(view: GroupView, m: Member): boolean {
  return can(view.me.role, 'admin.manage') && m.role !== 'owner' && !m.waiting;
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

/** Whether the viewer may take off the list someone who was added and never joined or predicted. */
export function mayDrop(view: GroupView, m: Member): boolean {
  return !!m.unused && can(view.me.role, 'member.remove') && m.role === 'member';
}
