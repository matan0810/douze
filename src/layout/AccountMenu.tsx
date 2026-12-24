import { can } from '../../shared/capabilities';
import { archive } from '../domain/archive';
import { memberName } from '../domain/groupYear';
import { groupPieces, memberPieces } from '../domain/pieces';
import { routeHash } from '../domain/routes';
import { useI18n } from '../i18n/context';
import { api } from '../net/api';
import { useAccount, useIsAdmin } from '../state/account';
import { clearSession, useSession } from '../state/session';
import { useShown } from '../state/shown';
import { Icon } from '../ui/Icon';
import { Popover } from '../ui/Popover';
import { Token } from '../ui/Token';
import styles from './Menu.module.css';
import bar from './NavBar.module.css';

/** The person's own circle in the bar, and everything about their account behind it. */
export function AccountMenu() {
  const { t, language, setLanguage } = useI18n();
  const session = useSession();
  const { group } = useAccount();
  const admin = useIsAdmin();
  const { source } = useShown();
  if (!session) return null;
  // The group's own record of them, once it is here: their colour, and their English name.
  const view = source?.group.id === group?.id ? source?.group : undefined;
  const name = view ? memberName(view.me, language) : (group?.me.name ?? session.name);
  const piece =
    (view
      ? groupPieces(view.members, archive.players).get(view.me.id)
      : memberPieces([name], archive.players).get(name)) ?? 'pink';

  const signOut = async () => {
    await api.signOut();
    clearSession();
  };
  return (
    <Popover
      label={t.account.open(name)}
      className={bar.avatar}
      side="end"
      button={<Token name={name} piece={piece} size="sm" />}
    >
      <div className={styles.who}>
        <Token name={name} piece={piece} />
        <div>
          <strong>{name}</strong>
          {group && <span className={styles.role}>{t.group.role[group.me.role]}</span>}
        </div>
      </div>
      <ul className={`${styles.list} ${styles.line}`}>
        {group && (
          <li>
            <a className={styles.item} href={routeHash({ name: 'group', id: group.id })}>
              <Icon name="group" />
              {can(group.me.role, 'settings.write') ? t.account.manage : t.account.theGroup}
            </a>
          </li>
        )}
        <li>
          <a className={styles.item} href={routeHash({ name: 'groups' })}>
            <Icon name="plus" />
            {t.account.another}
          </a>
        </li>
        {admin && (
          <li>
            <a className={styles.item} href={routeHash({ name: 'admin' })}>
              <Icon name="crown" />
              {t.admin.open}
            </a>
          </li>
        )}
        <li>
          <a className={styles.item} href={routeHash({ name: 'settings' })}>
            <Icon name="person" />
            {t.accountPage.title}
          </a>
        </li>
        <li>
          <button
            type="button"
            className={styles.item}
            aria-label={t.switchLanguageLabel}
            onClick={() => setLanguage(language === 'he' ? 'en' : 'he')}
          >
            <Icon name="language" />
            {t.otherLanguage}
          </button>
        </li>
      </ul>
      <ul className={`${styles.list} ${styles.line}`}>
        <li>
          <button type="button" className={styles.item} onClick={() => void signOut()}>
            <Icon name="close" />
            {t.signIn.out}
          </button>
        </li>
      </ul>
    </Popover>
  );
}
