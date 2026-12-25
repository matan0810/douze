import { can } from '../../shared/capabilities';
import { routeHash } from '../domain/routes';
import { navigate } from '../hooks/useRoute';
import { useI18n } from '../i18n/context';
import { useAccount } from '../state/account';
import { useRehearsal } from '../state/rehearsal';
import { Icon } from '../ui/Icon';
import { Popover } from '../ui/Popover';
import styles from './Menu.module.css';
import { MenuLink } from './MenuLink';
import bar from './NavBar.module.css';

/** The group on show, by name: a choice of the groups, and what there is to do with them. */
export function GroupPill() {
  const { t } = useI18n();
  const { state, group, choose } = useAccount();
  const { on } = useRehearsal();
  // The made-up group's name stands where the real one's does, and leads out of it.
  if (on)
    return (
      <a
        className={`${bar.group} ${bar.rehearsal}`}
        href={routeHash({ name: 'rehearsal' })}
        aria-label={t.rehearsal.end}
      >
        <span className={bar.groupName}>{t.rehearsal.name}</span>
        <Icon name="close" size={14} />
      </a>
    );
  if (state.kind !== 'ready' || !group) return null;
  return (
    <Popover
      label={t.account.groupMenu(group.name)}
      className={bar.group}
      side="start"
      button={
        <>
          <span className={bar.groupName}>{group.name}</span>
          <span aria-hidden="true">▾</span>
        </>
      }
    >
      <ul className={styles.list}>
        {state.groups.map((g) => (
          <li key={g.id}>
            <button
              type="button"
              className={styles.item}
              aria-current={g.id === group.id ? 'true' : undefined}
              onClick={() => {
                choose(g.id);
                navigate({ name: 'home' });
              }}
            >
              <span className={styles.name}>{g.name}</span>
            </button>
          </li>
        ))}
      </ul>
      <ul className={`${styles.list} ${styles.line}`}>
        <MenuLink
          to={{ name: 'group', id: group.id }}
          icon="group"
          label={can(group.me.role, 'settings.write') ? t.account.manage : t.account.theGroup}
        />
        <MenuLink to={{ name: 'groups' }} icon="plus" label={t.account.another} />
      </ul>
    </Popover>
  );
}
