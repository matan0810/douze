import { routeHash } from '../domain/routes';
import { navigate } from '../hooks/useRoute';
import { useI18n } from '../i18n/context';
import { useAccount } from '../state/account';
import { Popover } from '../ui/Popover';
import styles from './Menu.module.css';
import bar from './NavBar.module.css';

/** The group on show, by name: leads to its page, or, with several, to a choice of them. */
export function GroupPill() {
  const { t } = useI18n();
  const { state, group, choose } = useAccount();
  if (state.kind !== 'ready' || !group) return null;
  if (state.groups.length === 1)
    return (
      <a className={bar.group} href={routeHash({ name: 'group', id: group.id })}>
        <span className={bar.groupName}>{group.name}</span>
      </a>
    );
  return (
    <Popover
      label={t.account.switchGroup(group.name)}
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
    </Popover>
  );
}
