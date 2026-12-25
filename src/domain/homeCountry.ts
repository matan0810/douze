/**
 * The country a device is in, by its time zone: known without asking for a place, and sent
 * nowhere. Only the catalogue's countries; a test keeps the two together.
 */
export const ZONES: Readonly<Record<string, readonly string[]>> = {
  albania: ['Europe/Tirane'],
  armenia: ['Asia/Yerevan'],
  // Every zone of it: `countryOfZone`.
  australia: [],
  austria: ['Europe/Vienna'],
  azerbaijan: ['Asia/Baku'],
  belgium: ['Europe/Brussels'],
  'bosnia-and-herzegovina': ['Europe/Sarajevo'],
  bulgaria: ['Europe/Sofia'],
  croatia: ['Europe/Zagreb'],
  cyprus: ['Asia/Nicosia', 'Asia/Famagusta', 'Europe/Nicosia'],
  czechia: ['Europe/Prague'],
  denmark: ['Europe/Copenhagen'],
  estonia: ['Europe/Tallinn'],
  finland: ['Europe/Helsinki', 'Europe/Mariehamn'],
  france: ['Europe/Paris'],
  georgia: ['Asia/Tbilisi'],
  germany: ['Europe/Berlin', 'Europe/Busingen'],
  greece: ['Europe/Athens'],
  hungary: ['Europe/Budapest'],
  iceland: ['Atlantic/Reykjavik'],
  ireland: ['Europe/Dublin'],
  israel: ['Asia/Jerusalem', 'Asia/Tel_Aviv', 'Israel'],
  italy: ['Europe/Rome'],
  latvia: ['Europe/Riga'],
  lithuania: ['Europe/Vilnius'],
  luxembourg: ['Europe/Luxembourg'],
  malta: ['Europe/Malta'],
  moldova: ['Europe/Chisinau', 'Europe/Tiraspol'],
  montenegro: ['Europe/Podgorica'],
  netherlands: ['Europe/Amsterdam'],
  'north-macedonia': ['Europe/Skopje'],
  norway: ['Europe/Oslo'],
  poland: ['Europe/Warsaw'],
  portugal: ['Europe/Lisbon', 'Atlantic/Madeira', 'Atlantic/Azores'],
  romania: ['Europe/Bucharest'],
  'san-marino': ['Europe/San_Marino'],
  serbia: ['Europe/Belgrade'],
  slovenia: ['Europe/Ljubljana'],
  spain: ['Europe/Madrid', 'Atlantic/Canary', 'Africa/Ceuta'],
  sweden: ['Europe/Stockholm'],
  switzerland: ['Europe/Zurich'],
  ukraine: ['Europe/Kyiv', 'Europe/Kiev', 'Europe/Uzhgorod', 'Europe/Zaporozhye'],
  'united-kingdom': ['Europe/London', 'Europe/Belfast'],
};

export function countryOfZone(zone: string): string | undefined {
  if (zone.startsWith('Australia/')) return 'australia';
  return Object.keys(ZONES).find((id) => ZONES[id]?.includes(zone));
}

/** Everyone's turn once, in a new order each time, `first` before the others. */
export function turnsFrom(
  countries: readonly string[],
  first: string | undefined,
  random: () => number = Math.random,
): string[] {
  const others = countries
    .filter((id) => id !== first)
    .map((id) => ({ id, at: random() }))
    .sort((a, b) => a.at - b.at)
    .map((c) => c.id);
  return first !== undefined && countries.includes(first) ? [first, ...others] : others;
}
