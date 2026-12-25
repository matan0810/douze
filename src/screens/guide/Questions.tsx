import { useI18n } from '../../i18n/context';
import { Icon } from '../../ui/Icon';
import rows from '../../ui/Rows.module.css';
import styles from './Questions.module.css';

/** What only some groups or some evenings need: each answer opens on a tap. */
export function Questions() {
  const { t } = useI18n();
  const questions = [
    [t.guide.joker, t.guide.jokerText],
    [t.guide.semi, t.guide.semiText],
    [t.guide.invite, t.guide.inviteText],
    [t.guide.tie, t.guide.tieText],
  ];
  return (
    <section aria-label={t.guide.questions} className={rows.box}>
      {questions.map(([question, answer]) => (
        <details key={question} className={styles.question}>
          <summary className={rows.row}>
            {question}
            <Icon name="plus" size={16} />
          </summary>
          <p>{answer}</p>
        </details>
      ))}
    </section>
  );
}
