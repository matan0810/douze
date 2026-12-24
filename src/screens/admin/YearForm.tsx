import { useState } from 'react';
import type { OfficialYear } from '../../../shared/official';
import type { Stage } from '../../../shared/years';
import { setFinalists, setSemiCount, setSemiCountries } from '../../domain/game';
import { countryById } from '../../domain/archive';
import { MAX_SEMIS } from '../../domain/semis';
import {
  finalWaits,
  keepsSemis,
  missing,
  setCountries,
  straight,
  type YearForm as Form,
} from '../../domain/yearSetup';
import { useI18n } from '../../i18n/context';
import { Dialog } from '../../ui/Dialog';
import { FinalistsChooser } from '../../ui/FinalistsChooser';
import { Switch } from '../../ui/Switch';
import { useToast } from '../../ui/toastContext';
import { DetailsSection } from './DetailsSection';
import { FieldSection } from './FieldSection';
import styles from './Admin.module.css';

/** What is being chosen in the dialog: the year's countries, the final's field, or a semi's. */
type Choosing = { stage: 'year' } | { stage: 'final' } | { stage: 'semi'; index: number };

interface Props {
  form: Form;
  published: OfficialYear['published'];
  canSave: boolean;
  onChange: (change: (form: Form) => Form) => void;
  onSave: () => void;
}

/**
 * The year as the admin edits it, all on one page, in the order it becomes known: its details,
 * every country in it, whether the semis are played and who is in each, and then the final,
 * whose countries come from the semis once they are over.
 * Saving keeps a draft; no group sees it until it is published.
 */
export function YearForm({ form, published, canSave, onChange, onSave }: Props) {
  const { t, language } = useI18n();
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
  const title = !choosing
    ? ''
    : choosing.stage === 'semi'
      ? t.settings.semiCountries(choosing.index + 1)
      : choosing.stage === 'year'
        ? t.settings.countries
        : t.settings.final;
  const direct = straight(form);
  const first = form.countries.length ? undefined : t.admin.countriesFirst;
  const waits = finalWaits(form, published);
  const choose = () => {
    if (!choosing) return;
    onChange((f) =>
      choosing.stage === 'year'
        ? setCountries(f, chosen)
        : {
            ...f,
            ...(choosing.stage === 'final'
              ? setFinalists(f, chosen)
              : setSemiCountries(f, choosing.index, chosen)),
          },
    );
    setChoosing(null);
  };

  return (
    <>
      <div className={styles.stack}>
        <DetailsSection
          game={form}
          onChange={(change) => onChange((f) => ({ ...f, ...change(f) }))}
        />

        <FieldSection
          title={t.settings.countries}
          hint={t.settings.countriesHint}
          countries={form.countries}
          onEdit={() => open({ stage: 'year' }, form.countries)}
        />

        <section className={styles.section}>
          <h2 className="section-label">{t.settings.semis}</h2>
          <Switch
            label={t.settings.withSemis}
            hint={t.settings.withSemisHint}
            on={form.semis.length > 0}
            disabled={keepsSemis(published)}
            onChange={(on) => onChange((f) => ({ ...f, ...setSemiCount(f, on ? MAX_SEMIS : 0) }))}
          />
        </section>

        {form.semis.map((semi, i) => (
          <FieldSection
            key={i}
            title={t.settings.semiCountries(i + 1)}
            countries={semi.countries}
            waits={first}
            onEdit={
              closed(i === 0 ? 'semi-1' : 'semi-2')
                ? undefined
                : () => open({ stage: 'semi', index: i }, semi.countries)
            }
          />
        ))}

        <FieldSection
          title={t.settings.final}
          countries={form.finalists}
          waits={first ?? (waits ? t.admin.finalWaits : undefined)}
          hint={
            form.semis.length > 0 && direct.length > 0 && !closed('final')
              ? t.admin.straight(
                  direct.map((id) => countryById.get(id)?.name[language] ?? id).join(', '),
                )
              : undefined
          }
          onEdit={closed('final') ? undefined : () => open({ stage: 'final' }, form.finalists)}
        />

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
                onClick={choose}
              >
                {t.save}
              </button>
            </>
          }
        >
          <FinalistsChooser
            from={choosing.stage === 'year' ? undefined : form.countries}
            chosen={chosen}
            onChange={setChosen}
            taken={taken}
            hint={
              choosing.stage === 'semi'
                ? t.settings.semiHint
                : choosing.stage === 'year'
                  ? t.settings.countriesHint
                  : undefined
            }
          />
        </Dialog>
      )}
    </>
  );
}
