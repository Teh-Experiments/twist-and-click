/** Hues (OKLCH degrees) of the automatic colours: apart from each other and from the status colours. */
const AUTO_HUES = [293, 200, 160, 330, 250, 60, 15, 110];

/** A discipline, as far as its colour goes. */
export interface Colourable {
  id: number;
  /** The colour the school chose (#rrggbb); empty: the automatic one. */
  colour?: string | null;
}

/** The colour the app picks for a discipline, stable by its id so it stays put on every page. */
export function autoColour(disciplineId: number): string {
  return `oklch(0.66 0.14 ${AUTO_HUES[Math.abs(disciplineId) % AUTO_HUES.length]})`;
}

/**
 * The colour a discipline shows: the school's choice, or the automatic one.
 * Pages set it as --tint; the .tint class turns it into readable pastels.
 */
export function disciplineTint(discipline: Colourable | null | undefined): string {
  return discipline?.colour || autoColour(discipline?.id ?? 0);
}
