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
import { useAsk } from '../../ui/askContext';
import { StageBall } from '../../stage/StageBall';
import { Bands } from './Bands';
import { OpenDrawer } from './OpenDrawer';
import styles from './Plan.module.css';

interface Props {
  game: Game;
  /** The song on stage right now, where the site's admin says which. */
  onStage?: string | undefined;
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
export function PlanBoard({ game, onStage, storageKey, note, onChange, onSave, children }: Props) {
  const { t, language } = useI18n();
  const ask = useAsk();
  const [plan, setPlan] = useLocalStorage(storageKey, emptyPlan(), (value) =>
    parsePlan(value, game.finalists),
  );
  const [saving, setSaving] = useState(false);
  const [drawer, setDrawer] = useState<Drawer>();
  const [hot, setHot] = useState<Drawer>();
  // The song in hand: it stays until it has its place, whatever goes on stage meanwhile.
  const [held, setHeld] = useState<string>();
  const bands = useRef<HTMLDivElement>(null);
  const order = planOrder(game);
  const song = held ?? nextSong(plan, order, onStage);
  const country = song ? countryById.get(song) : undefined;
  const name = country?.name[language] ?? song ?? '';

  const letGo = () => {
    setDrawer(undefined);
    setHeld(undefined);
  };
  const step = (next: Plan) => {
    setPlan(next);
    onChange(plan, next);
    letGo();
  };
  const put = (into: Drawer, index: number) => song && step(place(plan, song, into, index));
  const choose = (into: Drawer) => {
    if (!plan.drawers[into].length) return put(into, 0);
    setHeld(song);
    setDrawer(into);
  };

  const pull = ({ x, y }: { x: number; y: number }, dropped: boolean) => {
    const under = DRAWERS.find((d) => {
      const box = bands.current?.querySelector(`[data-drawer="${d}"]`)?.getBoundingClientRect();
      return box && x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
    });
    setHot(dropped ? undefined : under);
    if (!dropped) setHeld(song);
    else if (under) choose(under);
    else setHeld(undefined);
  };

  const save = async () => {
    setSaving(true);
    if (await onSave(planRanking(plan))) setPlan(emptyPlan());
    else setSaving(false);
  };

  const undoButton = plan.placed.length > 0 && (
    <button
      type="button"
      className={styles.link}
      onClick={() => {
        const last = plan.placed.at(-1);
        step(undo(plan));
        setHeld(last);
      }}
    >
      {t.plan.undo}
    </button>
  );
  // With the song on stage known, a song's number is its place in the evening.
  const at = [
    onStage && song ? order.indexOf(song) + 1 : plan.placed.length + 1,
    order.length,
  ] as const;

  return (
    <div className={styles.board}>
      <div className={styles.show}>
        {song && (
          <span className="stage-chip num">
            {isReturning(plan, song)
              ? t.plan.returning(...at)
              : onStage && song !== onStage
                ? t.plan.upNext(...at)
                : t.plan.onStage(...at)}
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
              <button type="button" className={styles.link} onClick={letGo}>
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
            <button
              type="button"
              className={styles.link}
              onClick={() => {
                setPlan(skip(plan, song));
                letGo();
              }}
            >
              {t.plan.skip}
            </button>
          )}
          {plan.placed.length > 0 && (
            <button
              type="button"
              className={styles.link}
              onClick={async () => {
                if (
                  !(await ask({ text: t.plan.confirmRestart, yes: t.plan.restart, danger: true }))
                )
                  return;
                setPlan(emptyPlan());
                letGo();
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
