import { routeHash, type Route } from '../domain/routes';
import { Icon, type IconName } from '../ui/Icon';
import styles from './Menu.module.css';

/** A line of one of the bar's menus that leads to a screen. */
export function MenuLink({ to, icon, label }: { to: Route; icon: IconName; label: string }) {
  return (
    <li>
      <a className={styles.item} href={routeHash(to)}>
        <Icon name={icon} />
        {label}
      </a>
    </li>
  );
}
