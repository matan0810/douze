import { useState } from 'react';
import { ENDINGS, MAX_REHEARSAL, MIN_REHEARSAL, type Ending } from '../../domain/rehearsal';
import { routeHash } from '../../domain/routes';
import { useI18n } from '../../i18n/context';
import { useRehearsal } from '../../state/rehearsal';
import { PageTitle } from '../../ui/PageTitle';
import { Switch } from '../../ui/Switch';
import styles from './Admin.module.css';

const PLAYERS = 12;

/** The admin's dress rehearsal: how many made-up people, how it ends, and off it goes. */
export function RehearsalScreen() {
  const { t } = useI18n();
  const { start } = useRehearsal();
  const [players, setPlayers] = useState(PLAYERS);
  const [ending, setEnding] = useState<Ending>('clear');
  const [semis, setSemis] = useState(true);
  const plan = { players, ending, semis };
  return (
    <div className={styles.page}>
      <PageTitle title={t.rehearsal.title} lead={t.rehearsal.lead} />
      <div className={styles.stack}>
        <section className={styles.section}>
          <label className="section-label" htmlFor="players">
            {t.rehearsal.players}
          </label>
          <div className={styles.slide}>
            <input
              id="players"
              type="range"
              min={MIN_REHEARSAL}
              max={MAX_REHEARSAL}
              value={players}
              onChange={(e) => setPlayers(Number(e.target.value))}
            />
            <output htmlFor="players" className="num">
              {players}
            </output>
          </div>
        </section>
        <section className={styles.section}>
          <h2 id="ending" className="section-label">
            {t.rehearsal.ending}
          </h2>
          <div className={styles.count} role="group" aria-labelledby="ending">
            {ENDINGS.map((e) => (
              <button
                key={e}
                type="button"
                className={e === ending ? `${styles.option} ${styles.on}` : styles.option}
                aria-pressed={e === ending}
                onClick={() => setEnding(e)}
              >
                {t.rehearsal.endings[e]}
              </button>
            ))}
          </div>
        </section>
        <section className={styles.section}>
          <Switch
            label={t.settings.withSemis}
            hint={t.settings.withSemisHint}
            on={semis}
            onChange={setSemis}
          />
        </section>
        <section className={styles.section}>
          <button
            type="button"
            className={`stage-cta ${styles.begin}`}
            onClick={() => start(plan, 'start')}
          >
            {t.rehearsal.start}
          </button>
          <button type="button" className="btn btn-line" onClick={() => start(plan, 'ceremony')}>
            {t.rehearsal.toCeremony}
          </button>
          <p className={styles.none}>{t.rehearsal.safe}</p>
          <a href={routeHash({ name: 'admin' })}>{t.admin.back}</a>
        </section>
      </div>
    </div>
  );
}
