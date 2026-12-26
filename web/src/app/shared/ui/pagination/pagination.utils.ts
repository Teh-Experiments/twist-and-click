/**
 * The pages a pager shows as buttons: the first, the last and those next to
 * the current one, with null for a gap between them. A gap that would hide a
 * single page shows that page instead, so it never saves any room.
 *
 *   pageWindow(5, 10) -> [1, null, 4, 5, 6, null, 10]
 *   pageWindow(3, 10) -> [1, 2, 3, 4, null, 10]
 */
export function pageWindow(page: number, count: number, around = 1): (number | null)[] {
  const shown = new Set([1, count]);
  for (let p = page - around; p <= page + around; p++) if (p >= 1 && p <= count) shown.add(p);
  const pages = [...shown].filter((p) => p >= 1).sort((a, b) => a - b);
  const out: (number | null)[] = [];
  for (const p of pages) {
    const last = out.at(-1);
    if (typeof last === 'number' && p - last === 2) out.push(last + 1);
    else if (typeof last === 'number' && p - last > 2) out.push(null);
    out.push(p);
  }
  return out;
}

/** How many pages `total` rows fill, `size` to a page; at least one. */
export function pageCount(total: number, size: number): number {
  return Math.max(1, Math.ceil(total / size));
}
