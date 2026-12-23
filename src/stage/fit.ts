/** How wide a letter of the stage's font is, as a share of its size: its widest names fit. */
const LETTER = 0.42;

/**
 * The size of a title that must stay on one line: `max` in pixels, or less for a long name or
 * a narrow screen. `--stage-width` is the width it has (src/styles/global.css).
 */
export function fit(text: string, max: number): string {
  const letters = Math.max(1, [...text].length);
  return `min(${max}px, calc(var(--stage-width) / ${(letters * LETTER).toFixed(2)}))`;
}
