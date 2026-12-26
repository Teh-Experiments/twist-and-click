import { STRONG, pastelFor } from './ui/tone.utils';

/** A pastel per student for the initials circle, the same in every list. */
export function avatarClass(id: number): string {
  return STRONG[pastelFor(id)];
}

/** Up to two initials: "Lola Flores" → "LF". Words without a letter or a number (an emoji) don't count. */
export function initials(name: string): string {
  return name
    .split(/\s+/)
    .flatMap((w) => w.match(/[\p{L}\p{N}]/u) ?? [])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}
