import { countryById, countryName } from '../../domain/archive';
import type { Mark } from '../../domain/marks';
import { semiBadges } from '../../domain/badges';
import { qualifierCount, semiStandings, type Semi } from '../../domain/semis';
import { useI18n } from '../../i18n/context';
import { Dialog } from '../../ui/Dialog';
import { Flag } from '../../ui/Flag';
import { StageStickers } from '../../ui/StageStickers';
import { Token } from '../../ui/Token';
import card from '../results/PlayerCard.module.css';
import styles from './PickCard.module.css';

interface Props {
  semi: Semi;
  /** Whose card it is; nothing is open without one. */
  player: string | undefined;
  names: ReadonlyMap<string, string>;
  mark: (id: string) => Mark;
  onClose: () => void;
}

/** A player's card for a semi: the ten they named and the eleventh, lit where they were right. */
export function PickCard({ semi, player, names, mark, onClose }: Props) {
  const { t, language } = useI18n();
  const table = semiStandings(semi);
  const score = table.find((s) => s.player === player);
  const pick = semi.predictions.find((p) => p.player === player);
  const name = names.get(player ?? '') ?? '';
  const own = mark(player ?? '');
  const through = new Set(semi.qualifiers);
  const reserve = pick?.reserve;
  const country = (id: string) => (
    <li key={id} className={through.has(id) ? undefined : styles.out}>
      <Flag country={countryById.get(id)} size="xxl" />
      <span className={card.country}>{countryName(id, language)}</span>
      {id === reserve && (
        <span className={`${card.hit} stage-hit`} title={t.semi.reserve}>
          11
        </span>
      )}
    </li>
  );
  return (
    <Dialog
      open={!!score && !!pick}
      onClose={onClose}
      label={name}
      piece={own.piece}
      header={
        <div className={card.who}>
          <Token mark={own} size="xl" />
          <div className={card.head}>
            <h2 className={`stage-title ${card.name} ${name.length > 9 ? card.long : ''}`}>
              {name}
            </h2>
            {score && (
              <p className={card.place}>{t.card.place(score.rank, table.length, score.points)}</p>
            )}
          </div>
        </div>
      }
    >
      {score && pick && (
        <>
          <p className={card.stickers}>
            <StageStickers badges={semiBadges(table).get(score.player) ?? []} delay={0.3} />
          </p>
          <h3 className={card.heading}>
            {t.semi.hits(score.hits, qualifierCount(semi.countries))}
          </h3>
          <ul className={card.top}>
            {[...pick.picks]
              .sort((a, b) => Number(through.has(b)) - Number(through.has(a)))
              .map(country)}
            {reserve && country(reserve)}
          </ul>
        </>
      )}
    </Dialog>
  );
}
