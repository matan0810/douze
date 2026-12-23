import { useRef, useState } from 'react';
import { UNKNOWN } from '../../domain/marks';
import { scoredPlayers } from '../../domain/stats';
import { useI18n } from '../../i18n/context';
import { useShown, useShownGame } from '../../state/shown';
import { useMarks } from '../../state/useMarks';
import { StagePage } from '../../ui/StagePage';
import { YearSelect } from '../../ui/YearSelect';
import { BigFive } from './BigFive';
import { CountryWall } from './CountryWall';
import { PersonStats } from './PersonStats';
import { countryStory, stories } from './stories';
import { StoryWords } from './StoryWords';
import styles from './Stats.module.css';

/** What a final taught us, on the ball: story by story, any country, and any one of us. */
export function StatsScreen({ year }: { year: number }) {
  const { t, language } = useI18n();
  const game = useShownGame(year);
  const me = useShown().source?.group.me.id;
  const marks = useMarks();
  const [told, setTold] = useState<string>();
  const [country, setCountry] = useState<string>();
  const top = useRef<HTMLDivElement>(null);
  if (!game) return null;

  const mark = (id: string) => marks.get(id) ?? UNKNOWN;
  const names = new Map(game.players.map((p) => [p.id, p.name[language]]));
  const input = { game, names, mark, t, language };
  const list = stories(input);
  const at = Math.max(
    0,
    list.findIndex((s) => s.key === told),
  );
  const story = (country && countryStory(country, input)) || list[at];
  const bar = <YearSelect year={year} view="stats" />;
  if (!story)
    return (
      <StagePage
        bar={bar}
        show={{ kind: 'brand' }}
        words={
          <div className={styles.empty}>
            <h1 className={`stage-title ${styles.word}`}>{t.nav.stats}</h1>
            <p>{t.stats.waiting}</p>
          </div>
        }
      />
    );

  const tell = (key: string | undefined) => {
    setCountry(undefined);
    setTold(key);
  };
  const open = (id: string) => {
    setCountry(id);
    // On a wide screen the ball is already in sight, and the page does not move.
    top.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };
  const people = scoredPlayers(game);

  return (
    <div ref={top} className={styles.top}>
      <StagePage
        bar={bar}
        show={story.show}
        words={
          <StoryWords
            story={story}
            list={list}
            game={game}
            me={me}
            onTell={tell}
            // From a country back to the story it interrupted.
            next={country ? list[at]?.key : list[(at + 1) % list.length]?.key}
          />
        }
      >
        <CountryWall game={game} chosen={story.country} onChoose={open} />
        <PersonStats game={game} people={people} me={me} names={names} mark={mark} />
        <BigFive game={game} onChoose={open} />
      </StagePage>
    </div>
  );
}
