/**
 * People side by side on one line of places, when several stand on the same place or close to
 * it: everyone keeps their place, and whoever would cover another goes up a lane. `gap` is how
 * many places one of them is wide.
 */
export function lanes(places: readonly number[], gap: number): number[] {
  const last: number[] = [];
  const found = places.map(() => 0);
  places
    .map((place, i) => ({ place, i }))
    .sort((a, b) => a.place - b.place || a.i - b.i)
    .forEach(({ place, i }) => {
      const free = last.findIndex((before) => place - before >= gap);
      const lane = free === -1 ? last.length : free;
      last[lane] = place;
      found[i] = lane;
    });
  return found;
}
