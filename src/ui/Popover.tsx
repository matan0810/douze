import { useId, useRef, type ReactNode } from 'react';
import styles from './Popover.module.css';

interface Props {
  /** The button's name for screen readers. */
  label: string;
  button: ReactNode;
  className?: string;
  /** Which end of the bar the panel hangs from. */
  side: 'start' | 'end';
  children: ReactNode;
}

/**
 * A button of the bar that opens a small panel: the browser's own popover, so Esc and a tap
 * outside close it with no code of ours. Any choice in the panel closes it too.
 */
export function Popover({ label, button, className, side, children }: Props) {
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  return (
    <>
      <button type="button" className={className} aria-label={label} popoverTarget={id}>
        {button}
      </button>
      <div
        ref={panel}
        id={id}
        popover="auto"
        className={`${styles.panel} ${styles[side]}`}
        onClick={(e) => {
          if (e.target instanceof Element && e.target.closest('a, button'))
            panel.current?.hidePopover();
        }}
      >
        {children}
      </div>
    </>
  );
}
