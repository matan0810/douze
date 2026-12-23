import { useState } from 'react';
import { archive } from '../../domain/archive';
import { setDate, setHostCountry, setRunningOrder, type Game } from '../../domain/game';
import { useI18n } from '../../i18n/context';
import { PredictionEditor } from '../../picker/PredictionEditor';
import styles from './Admin.module.css';

interface Props {
  game: Game;
  onChange: (change: (game: Game) => Game) => void;
}

/** The year's details: its date and host, and the running order. */
export function DetailsSection({ game, onChange }: Props) {
  const { t, language } = useI18n();
  const known = new Set(archive.countries.map((c) => c.id));
  const countries = [...archive.countries].sort((a, b) =>
    a.name[language].localeCompare(b.name[language], language),
  );
  const [ordering, setOrdering] = useState(false);
  return (
    <section className={styles.section}>
      <h2 className="section-label">{t.admin.details}</h2>
      <div>
        <label className={styles.field}>
          <span className={styles.text}>
            <span className={styles.label}>{t.settings.date}</span>
            <span className={styles.hint}>{t.settings.dateHint}</span>
          </span>
          <input
            type="date"
            className={`input ${styles.date}`}
            value={game.date ?? ''}
            onChange={(e) => onChange((g) => setDate(g, e.target.value || null))}
          />
        </label>
        <label className={styles.field}>
          <span className={styles.text}>
            <span className={styles.label}>{t.settings.hostCountry}</span>
            <span className={styles.hint}>{t.settings.hostCountryHint}</span>
          </span>
          <select
            className={`input ${styles.date}`}
            value={game.hostCountry ?? ''}
            onChange={(e) => onChange((g) => setHostCountry(g, e.target.value || null, known))}
          >
            <option value="">{t.settings.noHost}</option>
            {countries.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name[language]}
              </option>
            ))}
          </select>
        </label>
        <div className={styles.field}>
          <span className={styles.text}>
            <span className={styles.label}>{t.settings.runningOrder}</span>
            <span className={styles.hint}>
              {t.settings.runningOrderHint} ·{' '}
              <span className="num">
                {game.runningOrder.length}/{game.finalists.length}
              </span>
            </span>
          </span>
          <button
            type="button"
            className="btn btn-line"
            disabled={!game.finalists.length}
            onClick={() => setOrdering(true)}
          >
            {t.edit}
          </button>
        </div>
      </div>
      {ordering && (
        <PredictionEditor
          title={t.settings.runningOrderTitle}
          hint={t.settings.runningOrderEditorHint}
          saveLabel={t.settings.saveRunningOrder}
          field={game.finalists}
          initial={game.runningOrder}
          onSave={(order) => {
            onChange((g) => setRunningOrder(g, order));
            setOrdering(false);
          }}
          onClose={() => setOrdering(false)}
        />
      )}
    </section>
  );
}
