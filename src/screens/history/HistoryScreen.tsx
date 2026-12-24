import { UNKNOWN } from '../../domain/marks';
import { podium } from '../../domain/podium';
import { careers, personKey } from '../../domain/stats';
import { useI18n } from '../../i18n/context';
import { useShown } from '../../state/shown';
import { useMarks } from '../../state/useMarks';
import { StageMessage } from '../../ui/StageMessage';
import { StagePage } from '../../ui/StagePage';
import { Standings } from '../results/Standings';
import { AllTime } from './AllTime';
import { Champions } from './Champions';
import { Rivalries } from './Rivalries';

/** Every final with its winner, and who leads across them, on the ball. */
export function HistoryScreen() {
  const { t, language } = useI18n();
  const { games, years, waiting, source } = useShown();
  const marks = useMarks();
  const finals = years.flatMap((y) => {
    const game = games.get(y);
    return game ? [game] : [];
  });
  // A final whose ceremony waits is in the list, and its winner nowhere.
  const told = finals.filter((g) => g.year !== waiting);
  const mark = (id: string) => marks.get(id) ?? UNKNOWN;
  const rows = podium(told)?.rows ?? [];
  const names = new Map(rows.map((r) => [r.id, r.name[language]]));
  const table = rows.map((r) => ({
    player: r.id,
    rank: r.rank,
    total: r.titles,
    highest: r.highest,
  }));
  const [first, another] = table.filter((r) => r.rank === 1);
  // The same person across the years, however they were known in each.
  const mine = finals.flatMap((g) => g.players).find((p) => p.id === source?.group.me.id);

  return (
    <StagePage
      show={first && !another ? { kind: 'player', mark: mark(first.player) } : { kind: 'brand' }}
      words={
        first ? (
          <Standings
            over={t.history.leads}
            table={table}
            names={names}
            mark={mark}
            small={(r) => (r.total ? t.home.titles(r.total) : t.home.highest(r.highest))}
          />
        ) : (
          <StageMessage title={t.nav.history} text={t.history.empty} />
        )
      }
    >
      <Champions finals={finals} waiting={waiting} mark={mark} />
      <AllTime all={careers(told)} mark={mark} />
      <Rivalries games={told} people={rows} me={mine && personKey(mine)} mark={mark} />
    </StagePage>
  );
}
