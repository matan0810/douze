import { useEffect, useRef } from 'react';
import { countryById } from '../../domain/archive';
import { averageGuess } from '../../domain/studio';
import { leaders, race, sealedFrom, TOP, type Runner } from '../../domain/ceremony';
import { useMedia } from '../../hooks/useMedia';
import { useI18n } from '../../i18n/context';
import { useStage } from '../../stage/context';
import { fit } from '../../stage/fit';
import { Icon } from '../../ui/Icon';
import { PodiumColumn } from '../../ui/PodiumColumn';
import { Token } from '../../ui/Token';
import { useCast } from './cast';
import styles from './Race.module.css';
import { SHORT, WIDE } from './sizes';

/** So many tokens of people who hit a country exactly; the rest are a number. */
const HITS = 7;

/** One country's scene: what everyone put it at, and how high it takes them. */
export function Race({ place }: { place: number }) {
  const { t, language } = useI18n();
  const { game, me, mark } = useCast();
  const stage = useStage();
  const short = useMedia(SHORT);
  const wide = useMedia(WIDE);
  const list = useRef<HTMLOListElement>(null);
  const all = race(game, place);
  // Before the last countries the points are sealed: whoever led then stays on the stage.
  const seal = sealedFrom(game.result?.length ?? 0);
  const sealed = place <= seal;
  const now = new Map(all.map((r) => [r.player, r]));
  const shown = leaders(sealed ? race(game, seal + 1) : all, me).map((r) => now.get(r.player) ?? r);
  const many = all.length > shown.length;
  const country = countryById.get(game.result?.[place - 1] ?? '');
  const name = country?.name[language] ?? '';
  const totals = shown.map((r) => r.total);
  const [low, high] = [Math.min(...totals), Math.max(...totals)];
  const hits = all.filter((r) => r.exact);

  // An exact hit among the first ten throws light from whoever made it.
  useEffect(() => {
    if (place > TOP) return;
    for (const el of list.current?.querySelectorAll('[data-hit]') ?? []) {
      const box = el.getBoundingClientRect();
      stage.burst(box.left + box.width / 2, box.top + box.height / 2, 16);
    }
  }, [place, stage]);

  return (
    <>
      <h1
        className={`stage-title ${styles.name}`}
        style={{ fontSize: wide ? `min(12.5dvh, ${fit(name, 128)})` : fit(name, short ? 66 : 92) }}
        aria-live="polite"
      >
        <span className="visually-hidden">{t.reveal.place(place)}: </span>
        {name}
      </h1>
      {(many || wide) && (
        <p className={styles.hits}>
          {wide && (
            <span>
              {t.studio.average} <b className="num">{averageGuess(all).toFixed(1)}</b>
            </span>
          )}
          {many && hits.length > 0 && <span className="stage-hit">{t.reveal.hit}</span>}
          {many &&
            hits
              .slice(0, HITS)
              .map((r) => <Token key={r.player} mark={mark(r.player)} size="sm" />)}
          {hits.length > HITS && <bdi>+{hits.length - HITS}</bdi>}
        </p>
      )}
      {sealed && !short && <p className={`stage-chip ${styles.sealed}`}>{t.reveal.sealed}</p>}
      <ol ref={list} className={styles.columns}>
        {shown.map((r) => (
          <Column
            key={r.player}
            runner={r}
            ranked={many}
            sealed={sealed}
            size={(sealed || r.total === high ? 80 : 66) * (short ? 0.76 : wide ? 1.3 : 1)}
            share={!sealed && high > low ? (r.total - low) / (high - low) : 0.4}
          />
        ))}
      </ol>
    </>
  );
}

interface ColumnProps {
  runner: Runner;
  /** In a large group the place is said, since the others are not on the stage. */
  ranked: boolean;
  /** Their points are kept for the end. */
  sealed: boolean;
  size: number;
  /** How high among those on the stage, 0 to 1. */
  share: number;
}

function Column({ runner: r, ranked, sealed, size, share }: ColumnProps) {
  const { t } = useI18n();
  const { name, mark, open } = useCast();
  return (
    <PodiumColumn
      mark={mark(r.player)}
      ball={Math.round(size)}
      height={
        ranked
          ? `calc(10dvh + ${share.toFixed(3)} * 7dvh)`
          : `calc(12dvh + ${share.toFixed(3)} * 11dvh)`
      }
      onOpen={() => open(r.player)}
      above={
        <>
          <span className={styles.gain}>
            {r.exact ? (
              <span className={`stage-hit ${styles.slap}`} data-hit>
                {t.reveal.hit}
              </span>
            ) : (
              <bdi className="num">+{r.gained}</bdi>
            )}
            {r.joker && <Icon name="joker" size={16} />}
          </span>
          <span className={styles.guess}>{t.reveal.guess(r.predicted)}</span>
        </>
      }
    >
      <strong className={`${styles.total} num`}>{sealed ? '?' : r.total}</strong>
      <span className={styles.who}>
        {ranked && !sealed && `${r.rank}. `}
        {name(r.player)}
      </span>
    </PodiumColumn>
  );
}
