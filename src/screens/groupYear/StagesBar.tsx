import type { Stage, StageView } from '../../../shared/years';
import { routeHash } from '../../domain/routes';
import { useI18n } from '../../i18n/context';
import { StageNav } from '../../ui/StageNav';
import styles from './GroupYear.module.css';

interface Props {
  group: string;
  year: number;
  stages: readonly StageView[];
  current: Stage;
}

/** The stages of the group's year, each its own address; hidden when there is only the final. */
export function StagesBar({ group, year, stages, current }: Props) {
  const { t } = useI18n();
  if (stages.length < 2) return null;
  const link = (stage: Stage, label: string) => ({
    label,
    href: routeHash({ name: 'groupYear', id: group, year, stage }),
    on: stage === current,
  });
  return (
    <div className={styles.stages}>
      <StageNav
        final={link('final', t.stage.final)}
        others={stages.flatMap(({ stage }) =>
          stage === 'final' ? [] : [link(stage, t.season.semi(stage === 'semi-1' ? 1 : 2))],
        )}
      />
    </div>
  );
}
