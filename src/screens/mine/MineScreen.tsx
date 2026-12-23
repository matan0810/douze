import { useEffect, useState } from 'react';
import type { MyGroup } from '../../../shared/accounts';
import { can } from '../../../shared/capabilities';
import { routeHash } from '../../domain/routes';
import { useI18n } from '../../i18n/context';
import { api, type Result } from '../../net/api';
import { PageTitle } from '../../ui/PageTitle';
import { GroupYearScreen } from '../groupYear/GroupYearScreen';
import styles from '../groups/Groups.module.css';

/** "My prediction": the newest year the group on show plays, with no address to know. */
export function MineScreen({ group }: { group: MyGroup }) {
  const { t } = useI18n();
  const [years, setYears] = useState<Result<number[]> | null>(null);

  useEffect(() => {
    let live = true;
    void api.years(group.id).then((answer) => {
      if (live) setYears(answer);
    });
    return () => {
      live = false;
    };
  }, [group.id]);

  if (years?.ok && years.value.length)
    return <GroupYearScreen id={group.id} year={Math.max(...years.value)} stage="final" />;

  return (
    <div className={styles.page}>
      <PageTitle eyebrow={t.eyebrow.group} start={t.nav.mine} end="" lead="" />
      {!years ? (
        <p className={styles.muted}>{t.group.loading}</p>
      ) : !years.ok ? (
        <p className="note note-warn" role="alert">
          {t.errors[years.error]}
        </p>
      ) : (
        <div className="empty frame">
          <p>{t.groupYear.noYears}</p>
          {can(group.me.role, 'settings.write') && (
            <a className="btn btn-primary" href={routeHash({ name: 'group', id: group.id })}>
              {t.account.manage}
            </a>
          )}
        </div>
      )}
    </div>
  );
}
