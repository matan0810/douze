import type { Ref } from 'react';
import { countryById } from '../../domain/archive';
import { DRAWERS, type Drawer, type Plan } from '../../domain/plan';
import { useI18n } from '../../i18n/context';
import { Flag } from '../../ui/Flag';
import styles from './Plan.module.css';

interface Props {
  plan: Plan;
  /** The drawer under the ball while it is being pulled. */
  hot?: Drawer | undefined;
  /** Without it the drawers are only shown. */
  onChoose?: ((drawer: Drawer) => void) | undefined;
  ref?: Ref<HTMLDivElement>;
}

/** As many flags as fit beside a drawer's name on a phone; the count says the rest. */
const FLAGS = 5;

/** The four drawers, the best places on top, with the songs already in each. */
export function Bands({ plan, hot, onChoose, ref }: Props) {
  const { t, language } = useI18n();
  return (
    <div ref={ref} className={styles.bands}>
      {DRAWERS.map((drawer) => {
        const songs = plan.drawers[drawer];
        const names = songs.map((id) => countryById.get(id)?.name[language] ?? id).join(', ');
        const inside = (
          <>
            <span>{t.plan.drawer[drawer]}</span>
            <span className={styles.inside} title={names}>
              {songs.slice(0, FLAGS).map((id) => (
                <Flag key={id} country={countryById.get(id)} size="xl" />
              ))}
              {songs.length > FLAGS && <span className="num">+{songs.length - FLAGS}</span>}
            </span>
            {songs.length > 0 && (
              <span className="visually-hidden">{t.plan.songs(songs.length)}</span>
            )}
          </>
        );
        const look = `${styles.band} ${styles[drawer]} ${hot === drawer ? styles.hot : ''}`;
        return onChoose ? (
          <button
            key={drawer}
            type="button"
            data-drawer={drawer}
            className={look}
            onClick={() => onChoose(drawer)}
          >
            {inside}
          </button>
        ) : (
          <div key={drawer} className={look}>
            {inside}
          </div>
        );
      })}
    </div>
  );
}
