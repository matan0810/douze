import { useRef, useState } from 'react';
import { UNKNOWN } from '../../domain/marks';
import { gameStandings } from '../../domain/stats';
import { navigate } from '../../hooks/useRoute';
import { useI18n } from '../../i18n/context';
import { StageBall } from '../../stage/StageBall';
import { useShown, useShownGame } from '../../state/shown';
import { useMarks } from '../../state/useMarks';
import { StageTabs } from '../../ui/StageTabs';
import { YearSelect } from '../../ui/YearSelect';
import { Comparison } from './Comparison';
import { compared } from './compared';
import { PlayerCard } from './PlayerCard';
import { ResultsActions } from './ResultsActions';
import styles from './ResultsScreen.module.css';
import { Standings } from './Standings';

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

  const compare = (id: string) => {
    setChosen(id);
    navigate({ name: 'final', year, view: 'table' });
    comparison.current?.scrollIntoView({ block: 'start' });
  };

  return (
    <div className={styles.page}>
      <div className={styles.bar}>
        <StageTabs
          year={year}
          semis={game.semis.length}
          season={game.options.season}
          view="table"
        />
        <YearSelect year={year} view="table" />
      </div>
      <StageBall
        show={champion && !another ? { kind: 'player', mark: mark(champion) } : { kind: 'brand' }}
        className={table.length ? styles.ball : styles.small}
      />
      {table.length ? (
        <Standings year={year} table={table} me={me} names={names} mark={mark} />
      ) : (
        <div className={styles.empty}>
          <h1 className={`stage-title ${styles.title}`}>{t.results.title}</h1>
          <p>
            {!game.finalists.length
              ? t.results.noFinalists
              : game.result
                ? t.results.noCompletePlayers
                : t.results.none}
          </p>
        </div>
      )}
      {table.length > 0 && <ResultsActions year={year} table={table} names={names} />}
      {game.result && (
        <Comparison
          ref={comparison}
          result={game.result}
          players={compared(table, me, chosen)}
          names={names}
          mark={mark}
        />
      )}
      <PlayerCard
        game={game}
        player={open}
        onClose={() => navigate({ name: 'final', year, view: 'table' })}
        onCompare={large && open && open !== me ? () => compare(open) : undefined}
      />
    </div>
  );
}
