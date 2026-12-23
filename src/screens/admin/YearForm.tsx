import { useState } from 'react';
import type { OfficialYear } from '../../../shared/official';
import type { Stage } from '../../../shared/years';
import { setFinalists, setSemiCount, setSemiCountries, type Game } from '../../domain/game';
import { MAX_SEMIS } from '../../domain/semis';
import { fewestSemis, missing } from '../../domain/yearSetup';
import { useI18n } from '../../i18n/context';
import { Dialog } from '../../ui/Dialog';
import { FinalistsChooser } from '../../ui/FinalistsChooser';
import { useToast } from '../../ui/toastContext';
import { DetailsSection } from './DetailsSection';
import { FieldSection } from './FieldSection';
import styles from './Admin.module.css';

/** What is being chosen in the dialog: the final's field, or a semi's. */
type Choosing = { stage: 'final' } | { stage: 'semi'; index: number };

interface Props {
  form: Game;
  published: OfficialYear['published'];
  canSave: boolean;
  onChange: (change: (form: Game) => Game) => void;
  onSave: () => void;
}

/**
 * The year as the admin edits it, all on one page: its details, and the countries of the final
 * and of each semi, set apart since the host and the big five reach the final without a semi.
 * Saving keeps a draft; no group sees it until it is published.
 */
export function YearForm({ form, published, canSave, onChange, onSave }: Props) {
  const { t } = useI18n();
  const toast = useToast();
  const [choosing, setChoosing] = useState<Choosing | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const closed = (stage: Stage) => published?.stages.some((s) => s.stage === stage && s.locked);

  const save = () => {
    const lacking = missing(form, published);
    // A draft may still lack its countries; what it does have needs a date to be kept by.
    if (lacking && lacking !== 'countries') toast(t.admin.missing[lacking]);
    else onSave();
  };
  const open = (what: Choosing, current: string[]) => {
    setChosen([...current]);
    setChoosing(what);
  };
  // A country is in one semi only: in the other semi's chooser it is taken.
  const taken = new Map<string, string>();
  if (choosing?.stage === 'semi')
    form.semis.forEach((semi, i) => {
      if (i !== choosing.index)
        semi.countries.forEach((id) => taken.set(id, t.settings.inOther(i + 1)));
    });
  const title =
    choosing?.stage === 'semi' ? t.settings.semiCountries(choosing.index + 1) : t.settings.final;

  return (
    <>
      <div className={styles.stack}>
        <DetailsSection game={form} onChange={onChange} />

        <FieldSection
          title={t.settings.final}
          countries={form.finalists}
          onEdit={closed('final') ? undefined : () => open({ stage: 'final' }, form.finalists)}
        />

        <section className={styles.section}>
          <h2 className="section-label">{t.settings.semis}</h2>
          <div className={styles.count} role="group" aria-label={t.settings.semiCount}>
            <span className={styles.countLabel}>{t.settings.semiCount}</span>
            {Array.from({ length: MAX_SEMIS + 1 }, (_, n) => (
              <button
                key={n}
                type="button"
                className={
                  n === form.semis.length ? `${styles.option} ${styles.on}` : styles.option
                }
                aria-pressed={n === form.semis.length}
                disabled={n < fewestSemis(published)}
                onClick={() => onChange((g) => setSemiCount(g, n))}
              >
                {n === 0 ? t.settings.none : n}
              </button>
            ))}
          </div>
        </section>

        {form.semis.map((semi, i) => (
          <FieldSection
            key={i}
            title={t.settings.semiCountries(i + 1)}
            countries={semi.countries}
            onEdit={
              closed(i === 0 ? 'semi-1' : 'semi-2')
                ? undefined
                : () => open({ stage: 'semi', index: i }, semi.countries)
            }
          />
        ))}

        <div className={canSave ? `${styles.save} ${styles.waiting}` : styles.save}>
          <button type="button" className="btn btn-primary" disabled={!canSave} onClick={save}>
            {t.admin.saveDraft}
          </button>
        </div>
      </div>

      {choosing && (
        <Dialog
          open
          wide
          onClose={() => setChoosing(null)}
          label={title}
          header={<h2 className={styles.dialogTitle}>{title}</h2>}
          footer={
            <>
              <button type="button" className="btn btn-line" onClick={() => setChoosing(null)}>
                {t.cancel}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={chosen.length < 2}
                onClick={() => {
                  onChange((g) =>
                    choosing.stage === 'final'
                      ? setFinalists(g, chosen)
                      : setSemiCountries(g, choosing.index, chosen),
                  );
                  setChoosing(null);
                }}
              >
                {t.save}
              </button>
            </>
          }
        >
          <FinalistsChooser
            chosen={chosen}
            onChange={setChosen}
            taken={taken}
            hint={choosing.stage === 'semi' ? t.settings.semiHint : undefined}
          />
        </Dialog>
      )}
    </>
  );
}
