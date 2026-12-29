/** French counts in octets; the other languages write bytes as English does. */
const UNITS: Record<string, [string, string, string]> = { fr: ['Ko', 'Mo', 'Go'] };
const BYTES: [string, string, string] = ['KB', 'MB', 'GB'];

/** "820 KB", "3,4 MB", "12 GB" ("12 Go" in French) in the interface language; nothing at all is "0 MB". */
export function formatBytes(bytes: number, locale: string): string {
  const [KB, MB, GB] = UNITS[locale.slice(0, 2)] ?? BYTES;
  const fmt = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const kb = bytes / 1024;
  const mb = kb / 1024;
  const gb = mb / 1024;
  if (gb >= 1) return `${fmt.format(gb)} ${GB}`;
  if (mb >= 1 || bytes <= 0) return `${fmt.format(Math.max(0, mb))} ${MB}`;
  return `${fmt.format(Math.max(1, kb))} ${KB}`;
}
