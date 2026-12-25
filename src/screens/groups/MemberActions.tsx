import { can } from '../../../shared/capabilities';
import type { GroupView, Member } from '../../../shared/groups';
import { memberName } from '../../domain/groupYear';
import { useI18n } from '../../i18n/context';
import { useAsk } from '../../ui/askContext';
import { api } from '../../net/api';
import { Dialog } from '../../ui/Dialog';
import { useToast } from '../../ui/toastContext';
import styles from './Groups.module.css';
import { mayManage, mayRelease } from './memberRules';

interface Props {
  view: GroupView;
  member: Member;
  onChange: (view: GroupView) => void;
  onClose: () => void;
}

/** What a manager may do to one member, each with what it means. */
export function MemberActions({ view, member, onChange, onClose }: Props) {
  const { t, language } = useI18n();
  const ask = useAsk();
  const toast = useToast();
  const name = memberName(member, language);
  const act = async (run: () => ReturnType<typeof api.release>) => {
    const answer = await run();
    if (!answer.ok) return toast(t.errors[answer.error]);
    onChange(answer.value);
    onClose();
  };
  const admin = member.role === 'admin';
  return (
    <Dialog
      open
      onClose={onClose}
      label={name}
      header={<h2 className={styles.moveTitle}>{name}</h2>}
    >
      <div className={styles.section}>
        {can(view.me.role, 'admin.manage') && mayManage(view, member) && (
          <>
            <button
              type="button"
              className="btn btn-line"
              onClick={() =>
                void act(() => api.setRole(view.id, member.id, admin ? 'member' : 'admin'))
              }
            >
              {admin ? t.group.removeAdmin : t.group.makeAdmin}
            </button>
            <p className={styles.muted}>{t.manage.adminHint}</p>
          </>
        )}
        {mayRelease(view, member) && (
          <>
            <button
              type="button"
              className="btn btn-line"
              onClick={async () => {
                if (await ask({ text: t.group.releaseConfirm(name), yes: t.group.release }))
                  void act(() => api.release(view.id, member.id));
              }}
            >
              {t.group.release}
            </button>
            <p className={styles.muted}>{t.manage.releaseHint}</p>
          </>
        )}
      </div>
    </Dialog>
  );
}
