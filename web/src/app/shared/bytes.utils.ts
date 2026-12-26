/** "820 KB", "3,4 MB", "12 GB" in the interface language. */
export function formatBytes(bytes: number, locale: string): string {
  const fmt = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const kb = bytes / 1024;
  const mb = kb / 1024;
  const gb = mb / 1024;
  if (gb >= 1) return `${fmt.format(gb)} GB`;
  if (mb >= 1) return `${fmt.format(mb)} MB`;
  return `${fmt.format(Math.max(1, kb))} KB`;
}
