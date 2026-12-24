import { useState } from 'react';
import type { OfficialStage } from '../../../shared/official';
import { useI18n } from '../../i18n/context';
import { Icon } from '../../ui/Icon';
import { useToast } from '../../ui/toastContext';
import { PredictionEditor } from '../../picker/PredictionEditor';
import { ResultQualifiers } from './ResultQualifiers';

interface Props {
  stage: OfficialStage;
  /** This phone's copy of the result, to start from (`knownResult`). */
  known: string[] | null;
  onSave: (result: string[] | null) => Promise<boolean>;
}

/**
 * The admin enters the official result of a closed stage, once, for every group; correcting it
 * is there for a mistake, not for following the night (the owner, 2026-11-28).
 */
export function ResultEntry({ stage, known, onSave }: Props) {
  const { t } = useI18n();
  const toast = useToast();
  const [editing, setEditing] = useState(false);

  if (stage.stage !== 'final')
    return (
      <ResultQualifiers
        semi={{ countries: stage.countries, qualifiers: stage.result, predictions: [] }}
        onSave={(qualifiers) => void onSave(qualifiers)}
      />
    );

  const save = async (order: string[]) => {
    if (order.length !== stage.countries.length) return toast(t.admin.resultHint);
    if (await onSave(order)) setEditing(false);
  };
  return (
    <div>
      <button
        type="button"
        className={stage.result ? 'btn btn-line' : 'btn btn-primary'}
        onClick={() => setEditing(true)}
      >
        <Icon name="results" size={16} />
        {stage.result ? t.admin.editResult : t.admin.enterResult}
      </button>
      {editing && (
        <PredictionEditor
          title={t.admin.resultTitle}
          hint={t.admin.resultHint}
          saveLabel={t.admin.saveResult}
          field={stage.countries}
          initial={stage.result ?? known ?? []}
          onSave={(order) => void save(order)}
          onClose={() => setEditing(false)}
        />
      )}
    </div>
  );
}
