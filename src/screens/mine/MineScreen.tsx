import { can } from '../../../shared/capabilities';
import type { GroupGames } from '../../../shared/groups';
import { routeHash } from '../../domain/routes';
import { useI18n } from '../../i18n/context';
import { PageTitle } from '../../ui/PageTitle';
import { GroupYearScreen } from '../groupYear/GroupYearScreen';
import styles from '../groups/Groups.module.css';

/** "My prediction": the newest year the group on show plays, with no address to know. */
export function MineScreen({ source: { group, years } }: { source: GroupGames }) {
  const { t } = useI18n();
  if (years.length)
    return (
      <GroupYearScreen id={group.id} year={Math.max(...years.map((y) => y.year))} stage="final" />
    );
  return (
    <div className={styles.page}>
      <PageTitle eyebrow={t.eyebrow.group} start={t.nav.mine} end="" lead="" />
      <div className="empty frame">
        <p>{t.groupYear.noYears}</p>
        {can(group.me.role, 'settings.write') && (
          <a className="btn btn-primary" href={routeHash({ name: 'group', id: group.id })}>
            {t.account.manage}
          </a>
        )}
      </div>
    </div>
  );
}
