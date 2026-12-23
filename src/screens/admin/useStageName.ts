import type { Stage } from '../../../shared/years';
import { useI18n } from '../../i18n/context';

/** A stage's name in the page's language. */
export function useStageName() {
  const { t } = useI18n();
  return (stage: Stage): string =>
    stage === 'final' ? t.stage.final : t.stage.semi(stage === 'semi-1' ? 1 : 2);
}
