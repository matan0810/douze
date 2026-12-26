import { can } from '../../../shared/capabilities';
import type { GroupView } from '../../../shared/groups';
import { routeHash } from '../../domain/routes';
import { useI18n } from '../../i18n/context';
import { useAsk } from '../../ui/askContext';
import { api } from '../../net/api';
import { inviteOf, rememberInvite } from '../../state/invites';
import { Icon } from '../../ui/Icon';
import { useToast } from '../../ui/toastContext';
import styles from './Groups.module.css';

/** The invitation: the link to pass on, and for the owner, a new one in its place. */
export function InviteBox({ view, onRenewed }: { view: GroupView; onRenewed: () => void }) {
  const { t } = useI18n();
  const ask = useAsk();
  const toast = useToast();
  const invite = inviteOf(view.id);
  const link = invite
    ? `${location.origin}${import.meta.env.BASE_URL}${routeHash({ name: 'join', id: view.id, secret: invite })}`
    : null;

  const canShare = 'share' in navigator;

  const renew = async () => {
    if (!(await ask({ text: t.group.renewConfirm, yes: t.group.renew }))) return;
    const answer = await api.renewInvite(view.id);
    if (!answer.ok) return toast(t.errors[answer.error]);
    rememberInvite(view.id, answer.value);
    onRenewed();
  };

  return (
    <section className={`${styles.section} ${styles.invite}`} aria-labelledby="invite">
      <h2 id="invite" className="section-label">
        {t.group.invite}
      </h2>
      <p className={styles.muted}>
        {link
          ? t.group.inviteHint
          : can(view.me.role, 'invite.rotate')
            ? t.manage.makeLinkHint
            : t.group.noInvite}
      </p>
      {link && (
        <>
          <p className={styles.link} dir="ltr">
            {link}
          </p>
          <div className={styles.actions}>
            {canShare && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() =>
                  navigator
                    .share({ text: t.group.shareText(view.name), url: link })
                    .catch(() => undefined)
                }
              >
                {t.group.share}
              </button>
            )}
            <button
              type="button"
              className={canShare ? 'btn btn-line' : 'btn btn-primary'}
              onClick={() =>
                navigator.clipboard.writeText(link).then(
                  () => toast(t.group.copied),
                  () => undefined,
                )
              }
            >
              {t.group.copy}
            </button>
          </div>
        </>
      )}
      {can(view.me.role, 'invite.rotate') && (
        <div className={styles.actions}>
          <button
            type="button"
            className={link ? 'btn btn-quiet' : 'btn btn-primary'}
            onClick={renew}
          >
            <Icon name="live" size={15} />
            {link ? t.group.renew : t.manage.makeLink}
          </button>
        </div>
      )}
    </section>
  );
}
