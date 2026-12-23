import { countryById } from '../../domain/archive';
import { badges } from '../../domain/badges';
import type { Game } from '../../domain/game';
import { UNKNOWN } from '../../domain/marks';
import { praises } from '../../domain/praise';
import { isComplete } from '../../domain/scoring';
import { gameStandings } from '../../domain/stats';
import { useI18n } from '../../i18n/context';
import { usePraise } from '../../i18n/usePraise';
import { useMarks } from '../../state/useMarks';
import { Dialog } from '../../ui/Dialog';
import { Flag } from '../../ui/Flag';
import { Token } from '../../ui/Token';
import { BadgeStickers } from './BadgeStickers';
import { Breakdown } from './Breakdown';
import styles from './PlayerCard.module.css';

const TOP = 10;

interface Props {
  game: Game;
  /** Whose card it is; nothing is open without one. */
  player: string | undefined;
  /** In the middle of the reveal: only the prediction, and nothing of how it did. */
  secret?: boolean;
  onClose: () => void;
  /** Puts them beside the person watching. */
  onCompare?: (() => void) | undefined;
}

/** A player's card, from wherever they are tapped: how they did, what for, and their top ten. */
export function PlayerCard({ game, player, secret = false, onClose, onCompare }: Props) {
  const { t, language } = useI18n();
  const say = usePraise();
  const marks = useMarks();
  const found = game.players.find((p) => p.id === player && isComplete(p.order, game.finalists));
  const table = gameStandings(game);
  const score = secret ? undefined : table.find((s) => s.player === found?.id);
  const name = found?.name[language] ?? '';
  const mark = marks.get(found?.id ?? '') ?? UNKNOWN;
  const words = score ? (praises(game).get(score.player) ?? []) : [];

  return (
    <Dialog
      open={!!found && (secret || !!score)}
      onClose={onClose}
      label={name}
      piece={mark.piece}
      header={
        <div className={styles.who}>
          <Token mark={mark} size="xl" />
          <div className={styles.head}>
            <h2 className={`stage-title ${styles.name} ${name.length > 9 ? styles.long : ''}`}>
              {name}
            </h2>
            <p className={styles.place}>
              {score
                ? t.card.place(score.rank, table.length, score.total)
                : t.card.guess(game.year)}
            </p>
          </div>
        </div>
      }
    >
      {score && (
        <div className={styles.words}>
          {words.map((p) => (
            <p key={p.kind}>{say(p)}</p>
          ))}
          <p className={styles.stickers}>
            <BadgeStickers badges={badges(game).get(score.player) ?? []} delay={0.3} />
          </p>
        </div>
      )}
      <h3 className={styles.heading}>{t.card.top}</h3>
      <ol className={styles.top}>
        {(found?.order ?? []).slice(0, TOP).map((id, i) => (
          <li key={id}>
            <span className="num" aria-hidden="true">
              {i + 1}
            </span>
            <Flag country={countryById.get(id)} size="xxl" />
            <span className={styles.country}>{countryById.get(id)?.name[language]}</span>
            {score && game.result?.[i] === id && (
              <span className={`stage-hit ${styles.hit}`}>{t.results.hit}</span>
            )}
          </li>
        ))}
      </ol>
      {onCompare && score && (
        <button type="button" className={`stage-cta ${styles.compare}`} onClick={onCompare}>
          {t.card.compare}
        </button>
      )}
      {score && (
        <details className={styles.details}>
          <summary>{t.card.byCountry}</summary>
          <Breakdown score={score} />
        </details>
      )}
    </Dialog>
  );
}
