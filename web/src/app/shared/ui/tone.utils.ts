/**
 * The colours a card, tile or icon circle can take. The four pastels are fixed;
 * brand follows the school's accent colour; stage is the dark top colour.
 */
export type Tone = 'peach' | 'pink' | 'mint' | 'sky' | 'brand' | 'stage' | 'muted';

/** A soft fill with readable text on it, for tiles and cards. */
export const SOFT: Record<Tone, string> = {
  peach: 'bg-peach text-peach-ink',
  pink: 'bg-pink text-pink-ink',
  mint: 'bg-mint text-mint-ink',
  sky: 'bg-sky text-sky-ink',
  brand: 'bg-brand-soft text-brand-ink',
  stage: 'bg-stage text-stage-foreground',
  muted: 'bg-muted text-foreground',
};

/** A stronger fill, for the icon circle that sits on a soft card or a white one. */
export const STRONG: Record<Tone, string> = {
  peach: 'bg-peach-strong text-peach-ink',
  pink: 'bg-pink-strong text-pink-ink',
  mint: 'bg-mint-strong text-mint-ink',
  sky: 'bg-sky-strong text-sky-ink',
  brand: 'bg-primary text-primary-foreground',
  stage: 'bg-stage text-stage-foreground',
  muted: 'bg-muted text-muted-foreground',
};

const PASTELS: Tone[] = ['peach', 'pink', 'mint', 'sky'];

/** A pastel picked from a number, so the same person always gets the same colour. */
export function pastelFor(n: number): Tone {
  return PASTELS[Math.abs(Math.trunc(n)) % PASTELS.length];
}
