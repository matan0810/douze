import { useRef, useState, type ReactNode } from 'react';
import { countryById } from '../../domain/archive';
import type { Game } from '../../domain/game';
import {
  DRAWERS,
  emptyPlan,
  isReturning,
  nextSong,
  parsePlan,
  place,
  planOrder,
  planRanking,
  skip,
  undo,
  type Drawer,
  type Plan,
} from '../../domain/plan';
import { useLocalStorage } from '../../hooks/useLocalStorage';
import { useI18n } from '../../i18n/context';
import { StageBall } from '../../stage/StageBall';
import { Bands } from './Bands';
import { OpenDrawer } from './OpenDrawer';
import styles from './Plan.module.css';

interface Props {
  game: Game;
  /** Where the plan in progress is kept (`planKey`). */
  storageKey: string;
  /** Whether the plan is saved as it goes. */
  note: (plan: Plan) => string;
  /** A step was made. Starting over is not one: what was saved stays until the next save. */
  onChange: (before: Plan, after: Plan) => void;
  /** Saves the ranking as the prediction; true once it is safe to forget the plan. */
  onSave: (order: string[]) => Promise<boolean>;
  /** The page's other ways on, under the board. */
  children?: ReactNode;
}

/** The song on stage is the ball itself: pulled, or sent by a tap, into one of four drawers. */
export function PlanBoard({ game, storageKey, note, onChange, onSave, children }: Props) {
  const { t, language } = useI18n();
  const [plan, setPlan] = useLocalStorage(storageKey, emptyPlan(), (value) =>
    parsePlan(value, game.finalists),
  );
  const [saving, setSaving] = useState(false);
  const [drawer, setDrawer] = useState<Drawer>();
  const [hot, setHot] = useState<Drawer>();
  const bands = useRef<HTMLDivElement>(null);
  const order = planOrder(game);
  const song = nextSong(plan, order);
  const country = song ? countryById.get(song) : undefined;
  const name = country?.name[language] ?? song ?? '';

  const step = (next: Plan) => {
    setPlan(next);
    onChange(plan, next);
    setDrawer(undefined);
  };
  const put = (into: Drawer, index: number) => song && step(place(plan, song, into, index));
  const choose = (into: Drawer) => (plan.drawers[into].length ? setDrawer(into) : put(into, 0));

  const pull = ({ x, y }: { x: number; y: number }, dropped: boolean) => {
    const under = DRAWERS.find((d) => {
      const box = bands.current?.querySelector(`[data-drawer="${d}"]`)?.getBoundingClientRect();
      return box && x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
    });
    setHot(dropped ? undefined : under);
    if (dropped && under) choose(under);
  };

  const save = async () => {
    setSaving(true);
    if (await onSave(planRanking(plan))) setPlan(emptyPlan());
    else setSaving(false);
  };

  const undoButton = plan.placed.length > 0 && (
    <button type="button" className={styles.link} onClick={() => step(undo(plan))}>
      {t.plan.undo}
    </button>
  );
  const at = [plan.placed.length + 1, order.length] as const;

  return (
    <div className={styles.board}>
      <div className={styles.show}>
        {song && (
          <span className="stage-chip num">
            {isReturning(plan, song) ? t.plan.returning(...at) : t.plan.onStage(...at)}
          </span>
        )}
        <StageBall
          show={country ? { kind: 'flag', code: country.code } : { kind: 'brand' }}
          className={styles.ball}
          onPull={song && !drawer ? pull : undefined}
        />
        <h1
          className={`stage-title ${styles.name} ${name.length > 9 ? styles.long : ''}`}
          aria-live="polite"
        >
          {song ? name : t.plan.allPlaced}
        </h1>
      </div>

      <div className={styles.choice}>
        {!song ? (
          <>
            <p className={styles.ask}>{t.plan.allPlacedText}</p>
            <Bands plan={plan} />
            <button
              type="button"
              className="stage-cta"
              disabled={saving}
              onClick={() => void save()}
            >
              {t.plan.saveMine}
            </button>
          </>
        ) : drawer ? (
          <>
            <p className={styles.ask}>
              {t.plan.chooseSlot(t.plan.drawer[drawer].replace('?', ''))}{' '}
              <button type="button" className={styles.link} onClick={() => setDrawer(undefined)}>
                {t.plan.back}
              </button>
            </p>
            <OpenDrawer
              drawer={drawer}
              songs={plan.drawers[drawer]}
              onSlot={(index) => put(drawer, index)}
            />
          </>
        ) : (
          <>
            <p className={styles.ask}>{t.plan.chooseDrawer}</p>
            <Bands ref={bands} plan={plan} hot={hot} onChoose={choose} />
          </>
        )}
        <div className={styles.links}>
          {undoButton}
          {song && !drawer && order.some((id) => id !== song && !plan.placed.includes(id)) && (
            <button type="button" className={styles.link} onClick={() => setPlan(skip(plan, song))}>
              {t.plan.skip}
            </button>
          )}
          {plan.placed.length > 0 && (
            <button
              type="button"
              className={styles.link}
              onClick={() => {
                if (!window.confirm(t.plan.confirmRestart)) return;
                setPlan(emptyPlan());
                setDrawer(undefined);
              }}
            >
              {t.plan.restart}
            </button>
          )}
          {children}
        </div>
        <p className={styles.note}>
          {note(plan)}
          {game.runningOrder.length < game.finalists.length && ` ${t.plan.noRunningOrder}`}
        </p>
      </div>
    </div>
  );
}
