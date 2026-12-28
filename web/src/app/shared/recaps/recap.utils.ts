/** "2:05" for 125 seconds. */
export function formatLength(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(Math.round(seconds) % 60).padStart(2, '0')}`;
}

/** Letters the notes of a class can have; the API has the same limit. */
export const MAX_NOTE = 2000;
