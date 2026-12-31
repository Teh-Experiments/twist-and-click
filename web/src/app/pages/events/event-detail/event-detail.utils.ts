import { SchoolEvent } from '../../../core/models/event.model';

/** Where to see the place on a map: the school's link, or a search for the address. */
export function mapLink(e: Pick<SchoolEvent, 'map_url' | 'address' | 'venue'>): string | null {
  if (e.map_url) return e.map_url;
  const place = [e.venue, e.address].filter(Boolean).join(', ');
  return e.address
    ? `https://www.openstreetmap.org/search?query=${encodeURIComponent(place)}`
    : null;
}

/** Text with its web addresses as links, in pieces a template can show safely. */
export function linkify(text: string): { text: string; url?: string }[] {
  const parts: { text: string; url?: string }[] = [];
  let last = 0;
  for (const m of text.matchAll(/https?:\/\/[^\s<>"]+[^\s<>".,;:!?)]/g)) {
    if (m.index > last) parts.push({ text: text.slice(last, m.index) });
    parts.push({ text: m[0], url: m[0] });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}
