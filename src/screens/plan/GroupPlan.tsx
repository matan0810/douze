import { useRef, useState } from 'react';
import type { GroupGames } from '../../../shared/groups';
import { isFinalEntry } from '../../../shared/years';
import { followsPlan, planKey, planRanking, type Plan } from '../../domain/plan';
import { routeHash } from '../../domain/routes';
import { navigate } from '../../hooks/useRoute';
import { useI18n } from '../../i18n/context';
import { useKept, useRehearsal } from '../../state/rehearsal';
import { useSongOnStage } from '../../state/site';
import { useShown } from '../../state/shown';
import { RulesLink } from '../../ui/RulesLink';
import { useToast } from '../../ui/toastContext';
import styles from './Plan.module.css';
import { PlanBoard } from './PlanBoard';

/**
 * Planning one's own prediction in the group. While the group has none of theirs, or has just
 * what this plan made, every step is saved there; a prediction made another way stays as it is
 * until the plan is saved in its place.
 */
export function GroupPlan({ source, year }: { source: GroupGames; year: number }) {
  const { t } = useI18n();
  const toast = useToast();
  const { server, on: rehearsing } = useRehearsal();
  const onStage = useSongOnStage(year, !rehearsing);
  const kept = useKept();
  const { games, reload } = useShown();
  const { me, id } = source.group;
  const game = games.get(year);
  const final = source.years.find((y) => y.year === year)?.stages.find((s) => s.stage === 'final');
  const found = final?.entries.find((e) => e.member === me.id)?.entry;
  const mine = found && isFinalEntry(found) ? found : undefined;
  // What this page sent last: newer than what the group on show has read back.
  const [sent, setSent] = useState<string[]>();
  const newest = useRef<string[]>(undefined);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const home = { name: 'groupYear', id, year, stage: 'final' } as const;

  /** One request at a time, and only the newest: quick taps never overtake each other. */
  const send = (order: string[]): Promise<boolean> => {
    setSent(order);
    newest.current = order;
    const run = queue.current.then(async () => {
      if (newest.current !== order) return true;
      const answer = await server.saveEntry(id, year, 'final', {
        order,
        joker: mine?.joker ?? null,
      });
      if (answer.ok) return true;
      toast(t.errors[answer.error]);
      if (answer.error === 'locked') reload();
      return false;
    });
    queue.current = run;
    return run;
  };

  const saved = sent ?? mine?.order ?? [];
  const change = (before: Plan, after: Plan) => {
    if (followsPlan(saved, before)) void send(planRanking(after));
  };

  const everyone = (
    <a className={styles.link} href={routeHash(home)}>
      {t.plan.toMine}
    </a>
  );
  if (!game || !final || final.locked)
    return (
      <div className={styles.closed}>
        <h1 className="stage-title">{t.eurovision(year)}</h1>
        <p>{final?.locked ? t.turn.closed : t.groupYear.noStages}</p>
        {everyone}
      </div>
    );
  return (
    <PlanBoard
      game={game}
      onStage={onStage}
      storageKey={kept(planKey(year, me.id))}
      note={(plan) => (followsPlan(saved, plan) ? t.plan.savedAlong : t.plan.savedApart)}
      onChange={change}
      onSave={async (order) => {
        if (!(await send(order))) return false;
        toast(t.groupYear.saved);
        navigate(home);
        return true;
      }}
    >
      {everyone}
      <RulesLink />
    </PlanBoard>
  );
}
