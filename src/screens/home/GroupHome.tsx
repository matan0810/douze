import type { GroupGames } from '../../../shared/groups';
import { useI18n } from '../../i18n/context';
import { StageBall } from '../../stage/StageBall';
import { useRehearsal } from '../../state/rehearsal';
import { RulesLink } from '../../ui/RulesLink';
import { DeviceGames } from '../groups/DeviceGames';
import styles from './GroupHome.module.css';
import { GroupPodium } from './GroupPodium';
import { TurnCard } from './TurnCard';

/** The group's front page: the stage with its podium, and what waits for me. */
export function GroupHome({ source }: { source: GroupGames }) {
  const { t } = useI18n();
  const { on } = useRehearsal();

  return (
    <div className={styles.page}>
      <div className={styles.stage}>
        <StageBall show={{ kind: 'brand' }} className={styles.ball} />
        <h1 className={`stage-title ${styles.slogan}`}>{t.slogan}</h1>
        <GroupPodium source={source} />
        <TurnCard source={source} />
        <RulesLink />
      </div>
      {/* It saves into the group, and a rehearsal's is made up. */}
      {!on && <DeviceGames key={source.group.id} source={source} />}
    </div>
  );
}
