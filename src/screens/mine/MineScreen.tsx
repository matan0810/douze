import { can } from '../../../shared/capabilities';
import type { GroupGames } from '../../../shared/groups';
import { myTurn } from '../../domain/myTurn';
import { routeHash } from '../../domain/routes';
import { comingYear } from '../../domain/yearSetup';
import { useI18n } from '../../i18n/context';
import { PageTitle } from '../../ui/PageTitle';
import { GroupYearScreen } from '../groupYear/GroupYearScreen';
import styles from '../groups/Groups.module.css';

/** "My prediction": the newest year the group on show plays, with no address to know. */
export function MineScreen({ source }: { source: GroupGames }) {
  const { group, years } = source;
  const { t } = useI18n();
  const year = comingYear(new Date());
  const turn = myTurn(source, year);
  if (years.length)
    return (
      <GroupYearScreen
        id={group.id}
        year={Math.max(...years.map((y) => y.year))}
        stage={'stage' in turn ? turn.stage : 'final'}
      />
    );
  return (
    <div className={styles.page}>
      <PageTitle eyebrow={t.eyebrow.group} start={t.nav.mine} end="" lead="" />
      <div className="empty frame">
        <p>{t.groupYear.noYears}</p>
        {can(group.me.role, 'settings.write') && (
          <a className="btn btn-primary" href={routeHash({ name: 'setup', id: group.id, year })}>
            {t.setup.openYear(year)}
          </a>
        )}
      </div>
    </div>
  );
}
