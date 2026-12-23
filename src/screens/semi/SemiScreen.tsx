import { archive } from '../../domain/archive';
import { playerPieces } from '../../domain/pieces';
import { semiView } from '../../domain/routes';
import { semiStandings } from '../../domain/semis';
import { useI18n } from '../../i18n/context';
import { useShownGame } from '../../state/shown';
import { PageTitle } from '../../ui/PageTitle';
import { StageTabs } from '../../ui/StageTabs';
import { YearSelect } from '../../ui/YearSelect';
import { QualifiersPanel } from './QualifiersPanel';
import { SemiBoard } from './SemiBoard';
import { SemiPicks } from './SemiPicks';
import styles from './SemiScreen.module.css';

/** One semi-final: who qualified, the picks of each player and the semi's own table. */
export function SemiScreen({ year, index }: { year: number; index: number }) {
  const { t, language } = useI18n();
  const game = useShownGame(year);
  if (!game) return null;
  const semi = game.semis[index];
  const view = semiView(index);
  const n = index + 1;
  const title = (
    <PageTitle
      eyebrow={t.eyebrow.semi(n, year)}
      start={t.semi.titleStart}
      end={t.semi.titleEnd(n)}
      lead={t.semi.lead}
      aside={<YearSelect year={year} view={view} />}
    />
  );

  if (!semi || !semi.countries.length)
    return (
      <div className={styles.page}>
        {title}
        <StageTabs year={year} semis={game.semis.length} season={game.options.season} view={view} />
        <div className="empty frame">
          <p>{t.semi.noCountries}</p>
        </div>
      </div>
    );

  const pieces = playerPieces(game, archive.players);
  const names = new Map(game.players.map((p) => [p.id, p.name[language]]));
  const table = semiStandings(semi);

  return (
    <div className={styles.page}>
      {title}
      <StageTabs year={year} semis={game.semis.length} season={game.options.season} view={view} />
      <div className={table.length ? styles.split : styles.single}>
        <div className={styles.side}>
          <QualifiersPanel semi={semi} />
          {game.players.length > 0 && <SemiPicks game={game} semi={semi} pieces={pieces} />}
        </div>
        {table.length > 0 && <SemiBoard semi={semi} table={table} names={names} pieces={pieces} />}
      </div>
    </div>
  );
}
