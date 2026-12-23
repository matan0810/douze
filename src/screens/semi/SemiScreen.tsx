import { useState } from 'react';
import { UNKNOWN } from '../../domain/marks';
import { semiView } from '../../domain/routes';
import { semiStandings } from '../../domain/semis';
import { useI18n } from '../../i18n/context';
import { useShown, useShownGame } from '../../state/shown';
import { useMarks } from '../../state/useMarks';
import { StageMessage } from '../../ui/StageMessage';
import { StagePage } from '../../ui/StagePage';
import { StageTabs } from '../../ui/StageTabs';
import { YearSelect } from '../../ui/YearSelect';
import { Standings } from '../results/Standings';
import { PickCard } from './PickCard';
import { SemiCountries } from './SemiCountries';

/** One semi-final: its champion on the ball, everyone after them, and who qualified. */
export function SemiScreen({ year, index }: { year: number; index: number }) {
  const { t, language } = useI18n();
  const game = useShownGame(year);
  const me = useShown().source?.group.me.id;
  const marks = useMarks();
  const [open, setOpen] = useState<string>();
  if (!game) return null;
  const semi = game.semis[index];
  const view = semiView(index);
  const n = index + 1;
  const mark = (id: string) => marks.get(id) ?? UNKNOWN;
  const names = new Map(game.players.map((p) => [p.id, p.name[language]]));
  const scores = semi ? semiStandings(semi) : [];
  const table = scores.map((s) => ({ ...s, total: s.points }));
  const [champion, another] = table.filter((s) => s.rank === 1);
  const mine = table.find((s) => s.player === me);

  return (
    <>
      <StagePage
        bar={
          <>
            <StageTabs
              year={year}
              semis={game.semis.length}
              season={game.options.season}
              view={view}
            />
            <YearSelect year={year} view={view} />
          </>
        }
        show={
          champion && !another ? { kind: 'player', mark: mark(champion.player) } : { kind: 'brand' }
        }
        words={
          champion ? (
            <Standings
              over={t.semi.champion(n, year)}
              table={table}
              names={names}
              mark={mark}
              note={mine && mine.rank > 3 && t.results.myPlace(mine.rank, table.length, mine.total)}
              onOpen={setOpen}
            />
          ) : (
            <StageMessage
              title={t.stage.semi(n)}
              text={
                !semi?.countries.length
                  ? t.semi.noCountries
                  : semi.qualifiers
                    ? t.semi.noPicks
                    : t.semi.noQualifiers
              }
            />
          )
        }
      >
        {semi && semi.countries.length > 0 && (
          <SemiCountries semi={semi} me={me} names={names} mark={mark} />
        )}
      </StagePage>
      {semi && (
        <PickCard
          semi={semi}
          player={open}
          names={names}
          mark={mark}
          onClose={() => setOpen(undefined)}
        />
      )}
    </>
  );
}
