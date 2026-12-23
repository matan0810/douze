import styles from './StageMessage.module.css';

/** The words of a page whose turn has not come: what it is, and what it waits for. */
export function StageMessage({ title, text }: { title: string; text: string }) {
  return (
    <div className={styles.message}>
      <h1 className={`stage-title ${styles.title}`}>{title}</h1>
      <p>{text}</p>
    </div>
  );
}
