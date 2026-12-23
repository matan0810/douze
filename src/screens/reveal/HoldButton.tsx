import { useEffect, useRef, type CSSProperties } from 'react';
import { useStage } from '../../stage/context';
import styles from './Reveal.module.css';

/** Seconds of holding until the light is on, and of letting go until it is gone. */
const UP = 1.3;
const DOWN = 0.55;

/**
 * Held down, the light grows until the champion is shown. A keyboard, a screen reader and
 * whoever asked for less motion get there with one press.
 */
export function HoldButton({ label, onLit }: { label: string; onLit: () => void }) {
  const stage = useStage();
  const button = useRef<HTMLButtonElement>(null);
  const holding = useRef(false);
  const lit = useRef(onLit);
  useEffect(() => {
    lit.current = onLit;
  });

  useEffect(() => {
    let charge = 0;
    let last = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const passed = Math.min(0.1, (now - last) / 1000);
      last = now;
      charge = Math.max(0, Math.min(1, charge + passed / (holding.current ? UP : -DOWN)));
      stage.setCharge(charge);
      button.current?.style.setProperty('--lit', `${charge * 100}%`);
      if (charge >= 1) {
        navigator.vibrate?.([40, 40, 160]);
        lit.current();
      } else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      stage.setCharge(0);
    };
  }, [stage]);

  const release = () => {
    holding.current = false;
  };
  return (
    <button
      ref={button}
      type="button"
      className={`stage-cta ${styles.hold}`}
      style={{ '--lit': '0%' } as CSSProperties}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        holding.current = true;
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => {
        if (e.detail === 0 || matchMedia('(prefers-reduced-motion: reduce)').matches) onLit();
      }}
    >
      {label}
    </button>
  );
}
