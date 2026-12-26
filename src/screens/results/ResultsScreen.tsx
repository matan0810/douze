import { useRef, useState } from 'react';
import { UNKNOWN } from '../../domain/marks';
import { routeHash } from '../../domain/routes';
import { gameStandings } from '../../domain/stats';
import { navigate } from '../../hooks/useRoute';
import { useI18n } from '../../i18n/context';
import { useShown, useShownGame } from '../../state/shown';
import { useMarks } from '../../state/useMarks';
import { StageMessage } from '../../ui/StageMessage';
import { StagePage } from '../../ui/StagePage';
import { StageTabs } from '../../ui/StageTabs';
import { YearSelect } from '../../ui/YearSelect';
import { Comparison } from './Comparison';
import { compared } from './compared';
import { DownloadYear } from './DownloadYear';
import { PlayerCard } from './PlayerCard';
import { ResultsActions } from './ResultsActions';
import { Standings } from './Standings';
import { TieNotes } from './TieNotes';

interface Props {
  year: number;
  /** The player whose card is open over the page. */
  open?: string;
}

/** A final's results: its champion on the stage, everyone after them, and the real order. */
export function ResultsScreen({ year, open }: Props) {
  const { t, language } = useI18n();
  const game = useShownGame(year);
  const me = useShown().source?.group.me.id;
  const marks = useMarks();
  const [chosen, setChosen] = useState<string>();
  const comparison = useRef<HTMLElement>(null);
  if (!game) return null;

  const table = gameStandings(game);
  const names = new Map(game.players.map((p) => [p.id, p.name[language]]));
  const mark = (id: string) => marks.get(id) ?? UNKNOWN;
  const champions = table.filter((s) => s.rank === 1).map((s) => s.player);
  const [champion, another] = champions;
  const large = table.length > 3;
  const mine = table.find((s) => s.player === me);

  const compare = (id: string) => {
    setChosen(id);
    navigate({ name: 'final', year, view: 'table' });
    comparison.current?.scrollIntoView({ block: 'start' });
  };

  const words = table.length ? (
    <>
      <Standings
        over={t.results.champion(year)}
        table={table}
        names={names}
        mark={mark}
        note={mine && mine.rank > 3 && t.results.myPlace(mine.rank, table.length, mine.total)}
        href={(id) => routeHash({ name: 'player', year, id })}
      />
      <TieNotes table={table} name={(id) => names.get(id) ?? id} me={me} />
      <ResultsActions year={year} table={table} names={names} mark={mark} />
    </>
  ) : (
    <StageMessage
      title={t.results.title}
      text={
        !game.finalists.length
          ? t.results.noFinalists
          : game.result
            ? t.results.noCompletePlayers
            : t.results.none
      }
    />
  );

  return (
    <>
      <StagePage
        bar={
          <>
            <StageTabs
              year={year}
              semis={game.semis.length}
              season={game.options.season}
              view="table"
            />
            <YearSelect year={year} view="table" />
          </>
        }
        show={champion && !another ? { kind: 'player', mark: mark(champion) } : { kind: 'brand' }}
        words={words}
      >
        {game.result && (
          <Comparison
            ref={comparison}
            result={game.result}
            players={compared(table, me, chosen)}
            names={names}
            mark={mark}
          />
        )}
        {table.length > 0 && <DownloadYear game={game} />}
      </StagePage>
      <PlayerCard
        game={game}
        player={open}
        onClose={() => navigate({ name: 'final', year, view: 'table' })}
        onCompare={large && open && open !== me ? () => compare(open) : undefined}
      />
    </>
  );
}
