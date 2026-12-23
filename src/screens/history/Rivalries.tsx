import { useState } from 'react';
import type { Game } from '../../domain/game';
import type { Mark } from '../../domain/marks';
import type { PodiumRow } from '../../domain/podium';
import { rivalriesOf } from '../../domain/stats';
import { useI18n } from '../../i18n/context';
import { PeopleRow } from '../../ui/PeopleRow';
import { Token } from '../../ui/Token';
import styles from './History.module.css';

interface Props {
  games: readonly Game[];
  people: readonly PodiumRow[];
  me: string | undefined;
  mark: (id: string) => Mark;
}

/** One of us against each of the others across the years: who finished above whom. */
export function Rivalries({ games, people, me, mark }: Props) {
  const { t, language } = useI18n();
  const [chosen, setChosen] = useState<string>();
  const who = people.find((p) => p.id === (chosen ?? me)) ?? people[0];
  if (!who || people.length < 2) return null;
  return (
    <section aria-labelledby="rivals">
      <h2 id="rivals" className="section-label">
        {t.history.rivals}
      </h2>
      <p className={styles.hint}>{t.history.rivalsHint}</p>
      <PeopleRow
        label={t.history.whose}
        people={people.map((p) => ({ id: p.id, name: p.name[language], mark: mark(p.id) }))}
        chosen={who.id}
        onChoose={setChosen}
      />
      <ul className={styles.fixtures}>
        {rivalriesOf(games, who.id).map(({ a, b, aWins, bWins }) => (
          <li key={b.key}>
            <span className={styles.side}>
              <Token mark={mark(a.key)} size="sm" />
              <span>{a.name[language]}</span>
            </span>
            {/* each number beside its player, in either reading direction */}
            <span className={`${styles.score} num`}>
              <span>{aWins}</span>
              <span aria-hidden="true">:</span>
              <span>{bWins}</span>
            </span>
            <span className={`${styles.side} ${styles.end}`}>
              <span>{b.name[language]}</span>
              <Token mark={mark(b.key)} size="sm" />
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
