import { can } from '../../../shared/capabilities';
import { routeHash } from '../../domain/routes';
import { navigate } from '../../hooks/useRoute';
import { memberName } from '../../domain/groupYear';
import { useI18n } from '../../i18n/context';
import { useAsk } from '../../ui/askContext';
import { api } from '../../net/api';
import { useAccount } from '../../state/account';
import { useShown } from '../../state/shown';
import { forgetInvite } from '../../state/invites';
import { Danger } from '../../ui/Danger';
import { Failed } from '../../ui/Failed';
import { PageTitle } from '../../ui/PageTitle';
import { useToast } from '../../ui/toastContext';
import { AuditLog } from './AuditLog';
import { DownloadData } from './DownloadData';
import { DeviceGames } from './DeviceGames';
import { GroupName } from './GroupName';
import { InviteBox } from './InviteBox';
import { MemberList } from './MemberList';
import { useGroupView } from './useGroupView';
import { ManageYear } from './ManageYear';
import styles from './Groups.module.css';

/** The group's one page: for a manager everything there is to manage, for a player who is in it. */
export function GroupScreen({ id }: { id: string }) {
  const { t, language } = useI18n();
  const ask = useAsk();
  const toast = useToast();
  const { state, reload, show } = useGroupView(id);
  const account = useAccount();
  const shown = useShown();
  const { source } = shown;

  if (state.kind !== 'ready')
    return (
      <div className={styles.page}>
        <PageTitle title={t.nav.groups} />
        {state.kind === 'loading' && <p className={styles.muted}>{t.group.loading}</p>}
        {state.kind === 'failed' && (
          <div className={styles.actions}>
            <p className="note note-warn" role="alert">
              {t.errors[state.error]}
            </p>
            <button type="button" className="btn btn-line" onClick={() => void reload()}>
              {t.group.retry}
            </button>
          </div>
        )}
        {state.kind === 'out' && (
          <div className={styles.actions}>
            <p className="note note-warn">{t.group.signedOut}</p>
            <a className="btn btn-line" href={routeHash({ name: 'groups' })}>
              {t.group.back}
            </a>
          </div>
        )}
      </div>
    );

  const { view } = state;
  const leave = async () => {
    if (!(await ask({ text: t.group.leaveConfirm, yes: t.group.leave }))) return;
    const answer = await api.leave(id);
    if (!answer.ok) return toast(t.errors[answer.error]);
    forgetInvite(id);
    await account.reload();
    navigate({ name: 'groups' });
  };
  const remove = async () => {
    const sure = {
      text: t.group.removeConfirm,
      yes: t.group.remove,
      danger: true,
      word: view.name,
    };
    if (!(await ask(sure))) return;
    const answer = await api.deleteGroup(id, view.name);
    if (!answer.ok) return toast(t.errors[answer.error]);
    forgetInvite(id);
    await account.reload();
    navigate({ name: 'groups' });
  };

  const manager = can(view.me.role, 'settings.write');
  return (
    <div className={styles.page}>
      <PageTitle
        title={view.name}
        lead={manager ? t.manage.lead : t.groups.as(memberName(view.me, language))}
      />
      <div className={styles.stack}>
        {manager && <InviteBox view={view} onRenewed={() => void reload()} />}
        {manager && <GroupName view={view} onRenamed={show} />}
        {source?.group.id === id ? (
          <>
            <ManageYear source={source} />
            <DeviceGames source={source} all />
          </>
        ) : shown.state === 'failed' ? (
          <Failed error={shown.error ?? 'unknown'} onRetry={shown.reload} />
        ) : (
          <p className={styles.muted}>{t.group.loading}</p>
        )}
        <MemberList view={view} onChange={show} />
        {source?.group.id === id && <DownloadData />}
        {can(view.me.role, 'audit.read') && <AuditLog group={id} />}
        {view.me.role !== 'owner' && (
          <div>
            <button type="button" className="btn btn-quiet" onClick={leave}>
              {t.group.leave}
            </button>
          </div>
        )}
        {can(view.me.role, 'group.delete') && (
          <Danger warning={t.group.removeWarning}>
            <button type="button" className="btn btn-danger" onClick={remove}>
              {t.group.remove}
            </button>
          </Danger>
        )}
      </div>
    </div>
  );
}
