import { UNKNOWN } from '../../domain/marks';
import { seasonStandings } from '../../domain/season';
import { useI18n } from '../../i18n/context';
import { useShown, useShownGame } from '../../state/shown';
import { useMarks } from '../../state/useMarks';
import { StageMessage } from '../../ui/StageMessage';
import { StagePage } from '../../ui/StagePage';
import { StageTabs } from '../../ui/StageTabs';
import { YearSelect } from '../../ui/YearSelect';
import { Standings } from '../results/Standings';
import { SeasonTable } from './SeasonTable';

/** The season: the final and the semis added up, its champion on the ball. */
export function SeasonScreen({ year }: { year: number }) {
  const { t, language } = useI18n();
  const game = useShownGame(year);
  const me = useShown().source?.group.me.id;
  const marks = useMarks();
  if (!game) return null;
  const table = game.options.season ? seasonStandings(game) : [];
  const mark = (id: string) => marks.get(id) ?? UNKNOWN;
  const names = new Map(game.players.map((p) => [p.id, p.name[language]]));
  const [champion, another] = table.filter((r) => r.rank === 1);
  const mine = table.find((r) => r.player === me);
  return (
    <StagePage
      bar={
        <>
          <StageTabs
            year={year}
            semis={game.semis.length}
            season={game.options.season}
            view="season"
          />
          <YearSelect year={year} view="season" />
        </>
      }
      show={
        champion && !another ? { kind: 'player', mark: mark(champion.player) } : { kind: 'brand' }
      }
      words={
        champion ? (
          <Standings
            over={t.season.champion(year)}
            table={table}
            names={names}
            mark={mark}
            note={mine && mine.rank > 3 && t.results.myPlace(mine.rank, table.length, mine.total)}
          />
        ) : (
          <StageMessage
            title={t.stage.season}
            text={game.options.season ? t.season.none : t.settings.seasonOff}
          />
        )
      }
    >
      {champion && (
        <SeasonTable table={table} semis={game.semis.length} names={names} mark={mark} />
      )}
    </StagePage>
  );
}
