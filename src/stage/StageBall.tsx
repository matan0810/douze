import { useEffect, useRef, type PointerEvent } from 'react';
import { useStage } from './context';
import { showKey, type Show } from './look';
import styles from './Stage.module.css';

interface Props {
  show: Show;
  className?: string | undefined;
  /**
   * The ball can be pulled down the page: where the finger is, and whether it let go there.
   * Pulling is a shortcut; the page has a button for whatever it does.
   */
  onPull?: ((at: { x: number; y: number }, dropped: boolean) => void) | undefined;
}

/** A pull starts after this far down; until then the finger may be turning the ball. */
const PULL = 26;

/** The place of the big mirror ball on a page. A finger turns it, taps it, or pulls it. */
export function StageBall({ show, className, onPull }: Props) {
  const stage = useStage();
  const slot = useRef<HTMLDivElement>(null);
  const grab = useRef<{ x: number; y: number; last: number; far: boolean; pulling: boolean }>(
    undefined,
  );

  useEffect(() => (slot.current ? stage.place(slot.current) : undefined), [stage]);
  const key = showKey(show);
  useEffect(() => {
    stage.show(show);
    // The key says all there is about what is shown.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, key]);

  const move = (e: PointerEvent) => {
    const g = grab.current;
    if (!g) return;
    const { clientX: x, clientY: y } = e;
    const [dx, dy] = [x - g.x, y - g.y];
    if (Math.hypot(dx, dy) > 8) g.far = true;
    if (onPull && (g.pulling || (dy > PULL && dy > Math.abs(dx)))) {
      g.pulling = true;
      stage.pull(x, y - 10, Math.min(1, dy / (window.innerHeight * 0.3)));
      onPull({ x, y }, false);
    } else stage.spin(x - g.last);
    g.last = x;
  };

  const end = (e: PointerEvent) => {
    const g = grab.current;
    if (!g) return;
    grab.current = undefined;
    stage.hold(false);
    if (g.pulling) {
      stage.release();
      // A finger the system took away (a call, a gesture) is not a choice.
      onPull?.(e.type === 'pointerup' ? { x: e.clientX, y: e.clientY } : { x: -1, y: -1 }, true);
    } else if (!g.far && e.type === 'pointerup') stage.tap(e.clientX, e.clientY);
  };

  return (
    <div
      ref={slot}
      aria-hidden="true"
      className={[styles.slot, onPull && styles.pulls, className].filter(Boolean).join(' ')}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        grab.current = {
          x: e.clientX,
          y: e.clientY,
          last: e.clientX,
          far: false,
          pulling: false,
        };
        stage.hold(true);
      }}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
    />
  );
}
