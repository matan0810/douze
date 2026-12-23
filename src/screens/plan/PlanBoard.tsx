import { useState } from 'react';
import { countryById } from '../../domain/archive';
import type { Game } from '../../domain/game';
import type { Piece } from '../../domain/pieces';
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
import { Flag } from '../../ui/Flag';
import { pieceColour } from '../../ui/pieceColour';
import { DrawerList } from './DrawerList';
import styles from './PlanScreen.module.css';

interface Props {
  game: Game;
  /** Where the plan in progress is kept (`planKey`). */
  storageKey: string;
  piece: Piece;
  /** A line above the songs: whether the plan is saved as it goes. */
  note?: (plan: Plan) => string;
  saveLabel: string;
  /** A step was made. Starting over is not one: what was saved stays until the next save. */
  onChange?: (before: Plan, after: Plan) => void;
  /** Saves the ranking as the prediction; true once it is safe to forget the plan. */
  onSave: (order: string[]) => Promise<boolean>;
  /** Back to choosing who is planning, where several share the device. */
  onDone?: () => void;
}

/** One player's plan: the song on stage, its drawer, its place there, and the drawers so far. */
export function PlanBoard({
  game,
  storageKey,
  piece,
  note,
  saveLabel,
  onChange,
  onSave,
  onDone,
}: Props) {
  const { t, language } = useI18n();
  const [plan, setPlan] = useLocalStorage(storageKey, emptyPlan(), (value) =>
    parsePlan(value, game.finalists),
  );
  const [saving, setSaving] = useState(false);
  const step = (next: Plan) => {
    setPlan(next);
    onChange?.(plan, next);
  };
  const [drawer, setDrawer] = useState<Drawer | null>(null);
  const order = planOrder(game);
  const song = nextSong(plan, order);
  const country = song ? countryById.get(song) : undefined;

  const put = (into: Drawer, index: number) => {
    if (!song) return;
    step(place(plan, song, into, index));
    setDrawer(null);
  };
  const choose = (into: Drawer) => (plan.drawers[into].length ? setDrawer(into) : put(into, 0));

  return (
    <div className={styles.board} style={pieceColour(piece)}>
      {game.runningOrder.length < game.finalists.length && (
        <p className="note note-info">{t.plan.noRunningOrder}</p>
      )}
      {note && <p className="note note-info">{note(plan)}</p>}
      {song ? (
        <section className={`piece-card ${styles.stage}`} aria-live="polite">
          <span className="eyebrow">
            {isReturning(plan, song) ? t.plan.returning : t.plan.onStage}
          </span>
          <span className={styles.song}>
            <Flag country={country} size="xl" />
            <strong>{country?.name[language] ?? song}</strong>
          </span>
          <span className={`${styles.count} num`}>
            {t.plan.song(plan.placed.length + 1, order.length)}
          </span>
          {drawer ? (
            <DrawerList
              title={`${t.plan.chooseSlot} · ${t.plan.drawer[drawer]}`}
              songs={plan.drawers[drawer]}
              onSlot={(index) => put(drawer, index)}
              onBack={() => setDrawer(null)}
            />
          ) : (
            <>
              <h2 className="section-label">{t.plan.chooseDrawer}</h2>
              <div className={styles.drawerButtons}>
                {DRAWERS.map((d) => (
                  <button key={d} type="button" className="btn btn-line" onClick={() => choose(d)}>
                    {t.plan.drawer[d]}
                  </button>
                ))}
              </div>
              {order.some((id) => id !== song && !plan.placed.includes(id)) && (
                <button
                  type="button"
                  className="btn btn-quiet"
                  onClick={() => setPlan(skip(plan, song))}
                >
                  {t.plan.skip}
                </button>
              )}
            </>
          )}
        </section>
      ) : (
        <section className={`piece-card ${styles.stage}`}>
          <p>{t.plan.allPlaced}</p>
          <button
            type="button"
            className="btn btn-primary"
            disabled={saving}
            onClick={async () => {
              setSaving(true);
              if (await onSave(planRanking(plan))) setPlan(emptyPlan());
              else setSaving(false);
            }}
          >
            {saveLabel}
          </button>
        </section>
      )}

      <section className={styles.drawers}>
        {DRAWERS.map((d) => (
          <div key={d} className={styles.drawer}>
            <h3 className={styles.drawerTitle}>
              {t.plan.drawer[d]} <span className="num">({plan.drawers[d].length})</span>
            </h3>
            {plan.drawers[d].length ? (
              <ol className={styles.chips}>
                {plan.drawers[d].map((id) => (
                  <li key={id} className={styles.chip}>
                    <Flag country={countryById.get(id)} size="sm" />
                    {countryById.get(id)?.name[language] ?? id}
                  </li>
                ))}
              </ol>
            ) : (
              <p className={styles.empty}>{t.plan.empty}</p>
            )}
          </div>
        ))}
      </section>

      <div className={styles.actions}>
        <button
          type="button"
          className="btn btn-line"
          disabled={!plan.placed.length}
          onClick={() => step(undo(plan))}
        >
          {t.plan.undo}
        </button>
        <button
          type="button"
          className="btn btn-quiet"
          disabled={!plan.placed.length}
          onClick={() => {
            if (window.confirm(t.plan.confirmRestart)) setPlan(emptyPlan());
          }}
        >
          {t.plan.restart}
        </button>
        {onDone && (
          <button type="button" className="btn btn-quiet" onClick={onDone}>
            {t.plan.who}
          </button>
        )}
      </div>
    </div>
  );
}
