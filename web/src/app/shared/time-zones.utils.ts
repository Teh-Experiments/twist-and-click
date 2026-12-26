/**
 * Browsers still list some places under the name they had years ago, and the
 * school's server may only know the one in use today.
 */
const RENAMED: Record<string, string> = {
  'Africa/Asmera': 'Africa/Asmara',
  'America/Buenos_Aires': 'America/Argentina/Buenos_Aires',
  'America/Catamarca': 'America/Argentina/Catamarca',
  'America/Coral_Harbour': 'America/Atikokan',
  'America/Cordoba': 'America/Argentina/Cordoba',
  'America/Godthab': 'America/Nuuk',
  'America/Indianapolis': 'America/Indiana/Indianapolis',
  'America/Jujuy': 'America/Argentina/Jujuy',
  'America/Louisville': 'America/Kentucky/Louisville',
  'America/Mendoza': 'America/Argentina/Mendoza',
  'Asia/Calcutta': 'Asia/Kolkata',
  'Asia/Katmandu': 'Asia/Kathmandu',
  'Asia/Rangoon': 'Asia/Yangon',
  'Asia/Saigon': 'Asia/Ho_Chi_Minh',
  'Atlantic/Faeroe': 'Atlantic/Faroe',
  'Europe/Kiev': 'Europe/Kyiv',
  'Pacific/Enderbury': 'Pacific/Kanton',
  'Pacific/Ponape': 'Pacific/Pohnpei',
  'Pacific/Truk': 'Pacific/Chuuk',
};

/** The name in use today for a time zone the browser gives. */
export function currentZoneName(zone: string): string {
  return RENAMED[zone] ?? zone;
}

/** How a time zone is written in lists: "America/New York". */
export function zoneLabel(zone: string): string {
  return zone.replaceAll('_', ' ');
}

/** Minutes that a zone's clocks are ahead of UTC at a moment. */
function minutesAhead(zone: string, at: Date): number {
  const clock = (timeZone: string) =>
    Date.parse(at.toLocaleString('sv-SE', { timeZone }).replace(' ', 'T') + 'Z');
  return (clock(zone) - clock('UTC')) / 60_000;
}

/**
 * What the clocks of one zone say when it is a given hour ("19:00") in
 * another. Looked up in winter and in summer: the first that differs, or the
 * same hour when both do not, as between Madrid and Paris.
 */
export function sameMomentIn(hour: string, from: string, to: string, year: number): string {
  const [h, m] = hour.split(':').map(Number);
  for (const month of [0, 6]) {
    const at = new Date(Date.UTC(year, month, 15));
    const moved = h * 60 + m - minutesAhead(from, at) + minutesAhead(to, at);
    const inDay = (moved + 24 * 60) % (24 * 60);
    if (moved !== h * 60 + m)
      return [Math.floor(inDay / 60), inDay % 60].map((n) => String(n).padStart(2, '0')).join(':');
  }
  return hour;
}

/** The time zone of this device. */
export function deviceTimeZone(): string {
  return currentZoneName(Intl.DateTimeFormat().resolvedOptions().timeZone);
}

/** Every time zone to choose from, by its name today, with the one already chosen. */
export function timeZones(chosen: string): string[] {
  const zones = Intl.supportedValuesOf('timeZone').map(currentZoneName);
  return [...new Set([...zones, chosen])].filter(Boolean).sort();
}
