import { useState } from 'react';
import { DEFAULT_YEAR_OPTIONS, type YearOptions, type YearView } from '../../../shared/years';
import { useI18n } from '../../i18n/context';
import { api } from '../../net/api';
import { Switch } from '../../ui/Switch';
import { useToast } from '../../ui/toastContext';

/** What a group's manager chooses in a year; everything else in it is official. */
export function YearChoices({ group, view }: { group: string; view: YearView }) {
  const { t } = useI18n();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const final = view.stages.find((s) => s.stage === 'final');
  const now: YearOptions = {
    joker: final?.joker ?? DEFAULT_YEAR_OPTIONS.joker,
    season: view.info?.season ?? DEFAULT_YEAR_OPTIONS.season,
  };
  // The answer is not kept here: every change makes the group on show be read again.
  const set = async (change: Partial<YearOptions>) => {
    setBusy(true);
    const answer = await api.setOptions(group, view.year, { ...now, ...change });
    setBusy(false);
    toast(answer.ok ? t.settings.saved : t.errors[answer.error]);
  };
  return (
    <div>
      {final && (
        <Switch
          label={t.settings.joker}
          hint={t.settings.jokerHint}
          on={now.joker}
          disabled={busy || final.locked}
          onChange={(joker) => void set({ joker })}
        />
      )}
      {view.stages.some((s) => s.stage !== 'final') && (
        <Switch
          label={t.settings.season}
          hint={t.settings.seasonHint}
          on={now.season}
          disabled={busy}
          onChange={(season) => void set({ season })}
        />
      )}
    </div>
  );
}
