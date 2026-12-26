import { routeHash } from '../../domain/routes';
import { useI18n } from '../../i18n/context';
import { useAccount } from '../../state/account';
import { resultYear, useShown } from '../../state/shown';
import { PageTitle } from '../../ui/PageTitle';
import styles from './GuideScreen.module.css';
import { Questions } from './Questions';
import { ScoringRules } from './ScoringRules';

/** A usual final's countries, for whoever has no group with a result to count. */
const USUAL_FINAL = 25;

/** How to play: the evening in four steps, how scoring works, and what people ask. */
export function GuideScreen({ at }: { at?: 'scoring' | undefined }) {
  const { t } = useI18n();
  const { group } = useAccount();
  const shown = useShown();
  const year = resultYear(shown);
  const size = (year !== undefined && shown.games.get(year)?.finalists.length) || USUAL_FINAL;
  const steps: { title: string; text: string; link?: { label: string; hash: string } }[] = [
    {
      title: t.guide.predict,
      text: t.guide.predictText,
      link: { label: t.guide.toMine, hash: routeHash({ name: 'mine' }) },
    },
    { title: t.guide.together, text: t.guide.togetherText },
    { title: t.guide.ceremony, text: t.guide.ceremonyText },
    {
      title: t.guide.podium,
      text: t.guide.podiumText,
      ...(year !== undefined && {
        link: { label: t.guide.toStats, hash: routeHash({ name: 'final', year, view: 'stats' }) },
      }),
    },
  ];

  return (
    <div className={styles.page}>
      <PageTitle title={t.guide.title} lead={t.guide.lead} />
      <ol className={styles.steps}>
        {steps.map(({ title, text, link }, i) => (
          <li key={title}>
            <span className={styles.number} aria-hidden="true">
              {i + 1}
            </span>
            <div>
              <h2>{title}</h2>
              <p>{text}</p>
              {/* Without a group there is nothing of theirs to lead to. */}
              {group && link && <a href={link.hash}>{link.label}</a>}
            </div>
          </li>
        ))}
      </ol>
      <ScoringRules size={size} here={at === 'scoring'} />
      <Questions />
    </div>
  );
}
