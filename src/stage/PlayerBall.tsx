import { useEffect, useRef } from 'react';
import type { Mark } from '../domain/marks';
import { PIECES } from '../domain/pieces';
import { useStage } from './context';
import { drawInitial, pieceRgb, playerPlain } from './look';
import { paintBall } from './paint';
import { mirrors } from './sphere';
import { sized } from './Stage';
import { css } from './colour';
import styles from './Stage.module.css';

const FINE = mirrors(13);
const COARSE = mirrors(8);
/** The canvas is wider than the ball, so the ball's glow has where to fall. */
const GLOW = 1.5;

/**
 * A player as a mirror ball of their own: their colours turning, their initial still. It turns at
 * its own pace and its own way, whatever the big ball does.
 */
export function PlayerBall({ mark, size }: { mark: Mark; size: number }) {
  const stage = useStage();
  const canvas = useRef<HTMLCanvasElement>(null);
  const { initial, piece, second } = mark;

  useEffect(() => {
    const own: Mark = second ? { initial, piece, second } : { initial, piece };
    const look = playerPlain(own);
    const colour = pieceRgb(piece);
    const box = size * GLOW;
    const r = size / 2;
    const c = box / 2;
    // Everyone starts at their own turn, so a row of balls does not glint as one.
    const start = initial.charCodeAt(0) % 7;
    // No two in a group have the same colour, so no two turn alike. In radians a second.
    const which = PIECES.indexOf(piece);
    const pace = (0.1 + (which % 5) * 0.02) * (which % 2 ? 1 : -1);
    return stage.addSmall((time) => {
      const el = canvas.current;
      if (!el) return;
      const g = sized(el, box, box, Math.min(2, window.devicePixelRatio || 1));
      if (!g) return;
      g.clearRect(0, 0, box, box);
      const glow = g.createRadialGradient(c, c, r * 0.8, c, c, c);
      glow.addColorStop(0, css(colour, 0.6));
      glow.addColorStop(1, css(colour, 0));
      g.fillStyle = glow;
      g.fillRect(0, 0, box, box);
      paintBall(g, [c, c, r], r < 30 ? COARSE : FINE, look, {
        turn: start + time * pace,
        time: time + start,
      });
      g.fillStyle = 'rgb(0 0 0 / 50%)';
      drawInitial(g, initial, c, c + r * 0.07, r * 1.12);
      g.fillStyle = '#fff';
      drawInitial(g, initial, c, c, r * 1.12);
    });
  }, [stage, initial, piece, second, size]);

  return (
    <canvas
      ref={canvas}
      className={styles.small}
      aria-hidden="true"
      style={{
        width: size * GLOW,
        height: size * GLOW,
        margin: (-size * (GLOW - 1)) / 2,
      }}
    />
  );
}
