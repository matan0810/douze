/** An average as people say it: 3.7, or 4. */
export function oneDecimal(n: number): string {
  return (Math.round(n * 10) / 10).toString();
}

/** A difference with its sign: +3.7, −2, 0. */
export function signed(n: number): string {
  const r = Math.round(n * 10) / 10;
  return r > 0 ? `+${r}` : r < 0 ? `−${Math.abs(r)}` : '0';
}
