import { useState } from 'react';
import type { YearView } from '../../../shared/years';
import type { Game } from '../../domain/game';
import { changesOf, missing } from '../../domain/yearSetup';
import { navigate } from '../../hooks/useRoute';
import { useI18n } from '../../i18n/context';
import { api, type Result } from '../../net/api';
import { useToast } from '../../ui/toastContext';

/**
 * Sends what a manager changed in a year: its stages, then its details. A failure half way
 * leaves the form as it is, and saving again sends only what is still missing.
 */
export function useYearSave(group: string, view: YearView, onView: (view: YearView) => void) {
  const { t } = useI18n();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const { year } = view;

  const send = async (draft: Game): Promise<boolean> => {
    const { set, remove, info } = changesOf(view, draft);
    const calls: (() => Promise<Result<YearView>>)[] = [
      ...set.map(
        ([stage, setup]) =>
          () =>
            api.setStage(group, year, stage, setup),
      ),
      ...remove.map((stage) => () => api.removeStage(group, year, stage)),
      ...(info ? [() => api.setYear(group, year, info)] : []),
    ];
    for (const call of calls) {
      const answer = await call();
      if (!answer.ok) {
        toast(t.errors[answer.error]);
        return false;
      }
      onView(answer.value);
    }
    return true;
  };

  const save = async (draft: Game) => {
    const lacking = missing(draft, view);
    if (lacking) return toast(t.setup.missing[lacking]);
    const { set, remove } = changesOf(view, draft);
    const lost = view.stages.some((s) => remove.includes(s.stage));
    if (lost && !window.confirm(t.setup.confirmRemove)) return;
    if (set.some(([, s]) => s.lockAt <= Date.now()) && !window.confirm(t.setup.confirmPast)) return;
    const opening = !view.stages.length;
    setBusy(true);
    const done = await send(draft);
    setBusy(false);
    if (!done) return;
    toast(opening ? t.setup.opened(year) : t.settings.saved);
    navigate(
      opening
        ? { name: 'groupYear', id: group, year, stage: 'final' }
        : { name: 'group', id: group },
    );
  };
  return { busy, save };
}
