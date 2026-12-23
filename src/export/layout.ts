/** In how many columns a table's rows stand; a third would leave no room for names. */
export function columnsFor(rows: number): number {
  return rows <= 6 ? 1 : 2;
}

/** A name cut to what fits, with an ellipsis where it was cut. */
export function shorten(name: string, fits: (text: string) => boolean): string {
  if (fits(name)) return name;
  const letters = [...name];
  while (letters.length > 1) {
    letters.pop();
    const cut = `${letters.join('').trimEnd()}…`;
    if (fits(cut)) return cut;
  }
  return letters.join('');
}
