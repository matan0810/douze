import { useEffect, useRef } from 'react';
import { maxScore } from '../../domain/scoring';
import { useI18n } from '../../i18n/context';
import styles from './ScoringRules.module.css';

/**
 * How a prediction is scored, at a glance, for a final of `size` countries, and how a tie is
 * settled. `here`: the address asks for these, so the page opens on them.
 */
export function ScoringRules({ size, here }: { size: number; here: boolean }) {
  const { t } = useI18n();
  const section = useRef<HTMLElement>(null);
  useEffect(() => {
    if (here) section.current?.scrollIntoView({ block: 'start' });
  }, [here]);
  return (
    <section ref={section} className={`${styles.scoring} fade`} style={{ animationDelay: '0.3s' }}>
      <h2 className="section-label">{t.home.scoringTitle}</h2>
      <dl className={styles.rules}>
        {[
          { label: t.home.exact, pts: t.home.exactPts },
          { label: t.home.offByOne, pts: t.home.offByOnePts },
          { label: t.home.winnerBonus, pts: t.home.winnerBonusPts },
          { label: t.home.maxScore, pts: t.points(maxScore(size)) },
        ].map((rule) => (
          <div key={rule.label} className={styles.rule}>
            <dt className={styles.pts}>
              <bdi>{rule.pts}</bdi>
            </dt>
            <dd>{rule.label}</dd>
          </div>
        ))}
      </dl>
      <p className={styles.note}>{t.home.scoringNote}</p>
      <h3 className={styles.tie}>{t.guide.tie}</h3>
      <p className={styles.note}>{t.guide.tieText}</p>
    </section>
  );
}
