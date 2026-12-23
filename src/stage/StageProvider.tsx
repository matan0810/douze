import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StageContext } from './context';
import { Stage } from './Stage';
import styles from './Stage.module.css';

/** The room behind every page, with its mirror ball; the pages stand in front of it. */
export function StageProvider({ children }: { children: ReactNode }) {
  const [stage] = useState(() => new Stage());
  const room = useRef<HTMLCanvasElement>(null);
  const ball = useRef<HTMLCanvasElement>(null);
  const front = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!room.current || !ball.current || !front.current) return undefined;
    return stage.attach({ room: room.current, ball: ball.current, front: front.current });
  }, [stage]);

  return (
    <StageContext.Provider value={stage}>
      <canvas ref={room} className={styles.back} aria-hidden="true" />
      <canvas ref={ball} className={styles.back} aria-hidden="true" />
      {children}
      <canvas ref={front} className={styles.front} aria-hidden="true" hidden />
    </StageContext.Provider>
  );
}
