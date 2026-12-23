import { useState } from 'react';
import type { Stage, YearView } from '../../../shared/years';
import { setFinalists, setSemiCount, setSemiCountries, type Game } from '../../domain/game';
import { MAX_SEMIS } from '../../domain/semis';
import { changesOf, draftOf, fewestSemis } from '../../domain/yearSetup';
import { useI18n } from '../../i18n/context';
import { Dialog } from '../../ui/Dialog';
import { FinalistsChooser } from '../../ui/FinalistsChooser';
import { DetailsSection } from './DetailsSection';
import { FieldSection } from './FieldSection';
import { useYearSave } from './useYearSave';
import styles from './YearSetup.module.css';

/** What is being chosen in the dialog: the final's field, or a semi's. */
type Choosing = { stage: 'final' } | { stage: 'semi'; index: number };

interface Props {
  group: string;
  view: YearView;
  /** What this device knows of the year, for one the group does not play yet. */
  known: Game | undefined;
  onView: (view: YearView) => void;
}

/**
 * The year as a manager edits it, all on one page: its details, and the countries of the final
 * and of each semi, set apart since the host and the big five reach the final without a semi.
 * Nothing changes in the group until it is saved.
 */
export function YearForm({ group, view, known, onView }: Props) {
  const { t } = useI18n();
  const [game, setGame] = useState(() => draftOf(view, known));
  const [choosing, setChoosing] = useState<Choosing | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const { busy, save } = useYearSave(group, view, onView);
  const closed = (stage: Stage) => view.stages.some((s) => s.stage === stage && s.locked);
  const opening = !view.stages.length;
  const { set, remove, info } = changesOf(view, game);
  const changed = opening || set.length > 0 || remove.length > 0 || !!info;

  const open = (what: Choosing, current: string[]) => {
    setChosen([...current]);
    setChoosing(what);
  };
  // A country is in one semi only: in the other semi's chooser it is taken.
  const taken = new Map<string, string>();
  if (choosing?.stage === 'semi')
    game.semis.forEach((semi, i) => {
      if (i !== choosing.index)
        semi.countries.forEach((id) => taken.set(id, t.settings.inOther(i + 1)));
    });
  const title =
    choosing?.stage === 'semi' ? t.settings.semiCountries(choosing.index + 1) : t.settings.final;

  return (
    <>
      <div className={styles.stack}>
        <DetailsSection game={game} closed={closed('final')} onChange={setGame} />

        <FieldSection
          title={t.settings.final}
          countries={game.finalists}
          onEdit={closed('final') ? undefined : () => open({ stage: 'final' }, game.finalists)}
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
                  n === game.semis.length ? `${styles.option} ${styles.on}` : styles.option
                }
                aria-pressed={n === game.semis.length}
                disabled={n < fewestSemis(view)}
                onClick={() => setGame((g) => setSemiCount(g, n))}
              >
                {n === 0 ? t.settings.none : n}
              </button>
            ))}
          </div>
        </section>

        {game.semis.map((semi, i) => (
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

        <div className={styles.save}>
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy || !changed}
            onClick={() => void save(game)}
          >
            {opening ? t.setup.open : t.setup.save}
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
                  setGame((g) =>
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
