import { useRef, useState } from 'react';
import type { GroupGames } from '../../../shared/groups';
import { isFinalEntry } from '../../../shared/years';
import { archive } from '../../domain/archive';
import { groupPieces } from '../../domain/pieces';
import { followsPlan, planKey, planRanking, type Plan } from '../../domain/plan';
import { routeHash } from '../../domain/routes';
import { navigate } from '../../hooks/useRoute';
import { useI18n } from '../../i18n/context';
import { api } from '../../net/api';
import { useShown } from '../../state/shown';
import { PageTitle } from '../../ui/PageTitle';
import { useToast } from '../../ui/toastContext';
import { PlanBoard } from './PlanBoard';
import styles from './PlanScreen.module.css';

/**
 * Planning one's own prediction in the group. While the group has none of theirs, or has just
 * what this plan made, every step is saved there; a prediction made another way stays as it is
 * until the plan is saved in its place.
 */
export function GroupPlan({ source, year }: { source: GroupGames; year: number }) {
  const { t } = useI18n();
  const toast = useToast();
  const { games, reload } = useShown();
  const { me, id, members } = source.group;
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
      const answer = await api.saveEntry(id, year, 'final', { order, joker: mine?.joker ?? null });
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

  return (
    <div className={styles.page}>
      <PageTitle
        eyebrow={t.eyebrow.plan(year)}
        start={t.plan.titleStart}
        end={t.plan.titleEnd}
        lead={t.plan.lead}
        aside={
          <a className="btn btn-quiet" href={routeHash(home)}>
            {t.plan.toMine}
          </a>
        }
      />
      {!game || !final ? (
        <p className="empty frame">{t.groupYear.noStages}</p>
      ) : final.locked ? (
        <p className="note">{t.turn.closed}</p>
      ) : (
        <PlanBoard
          game={game}
          storageKey={planKey(year, me.id)}
          piece={groupPieces(members, archive.players).get(me.id) ?? 'violet'}
          note={(plan) => (followsPlan(saved, plan) ? t.plan.savedAlong : t.plan.savedApart)}
          saveLabel={t.plan.saveMine}
          onChange={change}
          onSave={async (order) => {
            if (!(await send(order))) return false;
            toast(t.groupYear.saved);
            navigate(home);
            return true;
          }}
        />
      )}
    </div>
  );
}
