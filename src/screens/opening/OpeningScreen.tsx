import { useEffect, useState } from 'react';
import { countryById } from '../../domain/archive';
import { routeHash } from '../../domain/routes';
import { useMedia } from '../../hooks/useMedia';
import { useI18n } from '../../i18n/context';
import { prepare, type Show } from '../../stage/look';
import { StageBall } from '../../stage/StageBall';
import { Wordmark } from '../../ui/Wordmark';
import { SignInButton } from '../groups/SignInButton';
import styles from './OpeningScreen.module.css';

/** What the ball turns to while nobody is in yet: itself, then some of the countries. */
const TURNS: readonly Show[] = [
  { kind: 'brand' },
  ...['israel', 'italy', 'sweden', 'greece', 'ukraine', 'spain', 'france'].flatMap((id) => {
    const code = countryById.get(id)?.code;
    return code ? [{ kind: 'flag' as const, code }] : [];
  }),
];
const EACH = 3200;

/** All there is before signing in: the ball, what this is, and the one way in. */
export function OpeningScreen() {
  const { t } = useI18n();
  const still = useMedia('(prefers-reduced-motion: reduce)');
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    if (still) return;
    const next = TURNS[(turn + 1) % TURNS.length];
    if (next) prepare(next);
    const timer = setTimeout(() => setTurn((n) => (n + 1) % TURNS.length), EACH);
    return () => clearTimeout(timer);
  }, [still, turn]);
  return (
    <div className={styles.page}>
      <StageBall show={TURNS[turn] ?? { kind: 'brand' }} className={styles.ball} />
      <h1 className={styles.title}>
        <Wordmark size="hero" />
      </h1>
      <p className={`stage-title ${styles.slogan}`}>{t.slogan}</p>
      <p className={styles.lead}>{t.opening.lead}</p>
      <div className={styles.way}>
        <SignInButton />
      </div>
      <p className={styles.small}>{t.opening.invited}</p>
      <a className={`${styles.small} ${styles.privacy}`} href={routeHash({ name: 'privacy' })}>
        {t.privacy.link}
      </a>
    </div>
  );
}
