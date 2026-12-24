import { memberName } from '../../domain/groupYear';
import { routeHash } from '../../domain/routes';
import { useI18n } from '../../i18n/context';
import { useAccount } from '../../state/account';
import { useSession } from '../../state/session';
import { PageTitle } from '../../ui/PageTitle';
import { DeleteAccount } from './DeleteAccount';
import { SignOutButton } from './SignOutButton';
import styles from './Settings.module.css';

/** The account's own page (the template's standard): who is signed in, out, and deletion. */
export function SettingsScreen() {
  const { t, language } = useI18n();
  const session = useSession();
  const { group, state } = useAccount();
  if (!session) return null;
  const name = group ? memberName(group.me, language) : session.name;

  return (
    <div className={styles.page}>
      <PageTitle title={t.accountPage.title} />
      <section className={styles.section} aria-labelledby="account">
        <h2 id="account" className="section-label">
          {t.accountPage.account}
        </h2>
        <p>{t.accountPage.signedInAs(name)}</p>
        {state.kind === 'ready' && (
          <p className={styles.muted}>
            {t.account.code} <bdi className="num">{state.code}</bdi>
          </p>
        )}
        <SignOutButton />
        <a className={styles.link} href={routeHash({ name: 'privacy' })}>
          {t.privacy.title}
        </a>
      </section>
      <DeleteAccount />
    </div>
  );
}
