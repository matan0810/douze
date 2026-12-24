import { routeHash } from '../../domain/routes';
import { useI18n } from '../../i18n/context';
import { useAccount } from '../../state/account';
import { Icon } from '../../ui/Icon';
import { PageTitle } from '../../ui/PageTitle';
import styles from './Groups.module.css';
import { OpenGroup } from './OpenGroup';

/** The groups the account is in, and a way to open a new one. */
export function GroupsScreen() {
  const { t } = useI18n();
  const { state } = useAccount();
  const mine = state.kind === 'ready' ? state.groups : null;

  return (
    <div className={styles.page}>
      <PageTitle title={t.groups.title} lead={t.groups.lead} />
      <div className={styles.stack}>
        <section className={styles.section} aria-labelledby="mine">
          <h2 id="mine" className="section-label">
            {t.groups.mine}
          </h2>
          {mine === null ? (
            <p className={styles.muted}>{t.group.loading}</p>
          ) : mine.length === 0 ? (
            <p className="empty frame">{t.groups.none}</p>
          ) : (
            <ul className={styles.list}>
              {mine.map((m) => (
                <li key={m.id}>
                  <a className={styles.card} href={routeHash({ name: 'group', id: m.id })}>
                    <Icon name="players" size={18} />
                    <span className={styles.name}>{m.name}</span>
                    <span className={styles.muted}>{t.groups.as(m.me.name)}</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>

        <OpenGroup />
      </div>
    </div>
  );
}
