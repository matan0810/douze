import { countryById } from '../../domain/archive';
import type { Scene } from '../../domain/ceremony';
import { useI18n } from '../../i18n/context';
import { fit } from '../../stage/fit';
import { useCast } from './cast';
import { Duel } from './Duel';
import { Finale } from './Finale';
import { Intro } from './Intro';
import { Person } from './Person';
import { Race } from './Race';
import styles from './Reveal.module.css';

/** What stands under the ball in a scene. */
export function SceneView({ scene }: { scene: Scene }) {
  const { t, language } = useI18n();
  const { game } = useCast();
  switch (scene.kind) {
    case 'intro':
      return <Intro />;
    case 'country':
      return <Race place={scene.place} />;
    case 'winner': {
      const name = countryById.get(game.result?.[0] ?? '')?.name[language] ?? '';
      return (
        <div className={styles.words}>
          <p className={styles.over}>{t.reveal.winner}</p>
          <h1 className="stage-title" style={{ fontSize: fit(name, 132) }} aria-live="polite">
            {name}
          </h1>
          <p>{t.reveal.winnerText}</p>
        </div>
      );
    }
    case 'drum':
      return scene.players.length > 1 ? (
        <Duel players={scene.players} />
      ) : (
        <h1 className={`stage-title ${styles.words} ${styles.drum}`}>
          {t.reveal.drum[0]}
          <br />
          {t.reveal.drum[1]}
        </h1>
      );
    case 'person':
      return <Person key={scene.rank} rank={scene.rank} players={scene.players} />;
    case 'all':
      return <Finale />;
  }
}
