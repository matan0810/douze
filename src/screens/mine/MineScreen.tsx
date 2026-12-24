import { useState } from 'react';
import type { GroupGames } from '../../../shared/groups';
import { isFinalEntry } from '../../../shared/years';
import { myTurn } from '../../domain/myTurn';
import { emptyPlan, followsPlan, parsePlan, planKey } from '../../domain/plan';
import { comingYear } from '../../domain/yearSetup';
import { loadStored } from '../../hooks/storage';
import { useKept } from '../../state/rehearsal';
import { useI18n } from '../../i18n/context';
import { PageTitle } from '../../ui/PageTitle';
import { GroupYearScreen } from '../groupYear/GroupYearScreen';
import styles from '../groups/Groups.module.css';
import { GroupPlan } from '../plan/GroupPlan';

/**
 * "My prediction": the newest year the group on show plays, with no address to know. A final
 * still to be predicted opens on the stage; one already made another way, or finished, on the
 * year's page, with everyone's.
 */
export function MineScreen({ source }: { source: GroupGames }) {
  const { group, years } = source;
  const { t } = useI18n();
  const kept = useKept();
  const turn = myTurn(source, comingYear(new Date()));
  // Once on the stage it stays: finishing the prediction does not pull it from under them. A
  // year that opens while they are here (the group is read again) opens it too.
  const [onStage, setOnStage] = useState(false);
  const waits = () => {
    if (turn.kind !== 'predict' || turn.stage !== 'final') return false;
    if (turn.placed === 0) return true;
    const final = years.find((y) => y.year === turn.year)?.stages.find((s) => s.stage === 'final');
    const mine = final?.entries.find((e) => e.member === group.me.id)?.entry;
    if (!final || !mine || !isFinalEntry(mine) || turn.placed >= turn.of) return false;
    const plan = loadStored(kept(planKey(turn.year, group.me.id)), emptyPlan(), (value) =>
      parsePlan(value, final.countries),
    );
    return plan.placed.length > 0 && followsPlan(mine.order, plan);
  };
  if (!onStage && waits()) setOnStage(true);
  if (onStage && turn.kind === 'predict') return <GroupPlan source={source} year={turn.year} />;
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
      <PageTitle title={t.nav.mine} />
      <div className="empty frame">
        <p>{t.groupYear.noYears}</p>
      </div>
    </div>
  );
}
