import { useEffect, useState } from 'react';
import { countryById } from '../../domain/archive';
import { countryOfZone, turnsFrom } from '../../domain/homeCountry';
import { useMedia } from '../../hooks/useMedia';
import { useI18n } from '../../i18n/context';
import { prepare, type Show } from '../../stage/look';
import { StageBall } from '../../stage/StageBall';
import { Wordmark } from '../../ui/Wordmark';
import { SignInButton } from '../groups/SignInButton';
import styles from './OpeningScreen.module.css';

/**
 * What the ball turns to while nobody is in yet: the country the device is in, or the ball
 * itself where that is not one of the contest's; then all the others, in a new order each visit.
 */
function turnsHere(): Show[] {
  const home = countryOfZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
  const flags = turnsFrom([...countryById.keys()], home).flatMap((id): Show[] => {
    const code = countryById.get(id)?.code;
    return code ? [{ kind: 'flag', code }] : [];
  });
  return home ? flags : [{ kind: 'brand' }, ...flags];
}
const EACH = 3200;

/** All there is before signing in: the ball, what this is, and the one way in. */
export function OpeningScreen() {
  const { t } = useI18n();
  const still = useMedia('(prefers-reduced-motion: reduce)');
  const [turns] = useState(turnsHere);
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    if (still) return;
    const next = turns[(turn + 1) % turns.length];
    if (next) prepare(next);
    const timer = setTimeout(() => setTurn((n) => (n + 1) % turns.length), EACH);
    return () => clearTimeout(timer);
  }, [still, turn, turns]);
  return (
    <div className={styles.page}>
      <StageBall show={turns[turn] ?? { kind: 'brand' }} className={styles.ball} />
      <h1 className={styles.title}>
        <Wordmark size="hero" />
      </h1>
      <p className={`stage-title ${styles.slogan}`}>{t.slogan}</p>
      <p className={styles.lead}>{t.opening.lead}</p>
      <div className={styles.way}>
        <SignInButton />
      </div>
      <p className={styles.small}>{t.opening.invited}</p>
    </div>
  );
}
