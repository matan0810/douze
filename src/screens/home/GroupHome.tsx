import type { GroupGames } from '../../../shared/groups';
import { useI18n } from '../../i18n/context';
import { StageBall } from '../../stage/StageBall';
import { useRehearsal } from '../../state/rehearsal';
import { resultYear, useShown } from '../../state/shown';
import { DeviceGames } from '../groups/DeviceGames';
import styles from './GroupHome.module.css';
import { GroupPodium } from './GroupPodium';
import { ScoringRules } from './ScoringRules';
import { TurnCard } from './TurnCard';

/** The group's front page: the stage with its podium, what waits for me, and how scoring works. */
export function GroupHome({ source }: { source: GroupGames }) {
  const { t } = useI18n();
  const shown = useShown();
  const { on } = useRehearsal();
  const year = resultYear(shown);
  const size = year === undefined ? 0 : (shown.games.get(year)?.finalists.length ?? 0);

  return (
    <div className={styles.page}>
      <div className={styles.stage}>
        <StageBall show={{ kind: 'brand' }} className={styles.ball} />
        <h1 className={`stage-title ${styles.slogan}`}>{t.slogan}</h1>
        <GroupPodium source={source} />
        <TurnCard source={source} />
      </div>
      {/* It saves into the group, and a rehearsal's is made up. */}
      {!on && <DeviceGames key={source.group.id} source={source} />}
      <ScoringRules size={size || 25} />
    </div>
  );
}
