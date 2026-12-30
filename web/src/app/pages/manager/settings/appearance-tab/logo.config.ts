import { ShrinkOptions } from '../../../../shared/shrink-image.utils';

/**
 * A logo small enough to store with the school's settings: at most 512 px on
 * its longest side, as WebP, or PNG where the browser cannot write WebP. The
 * API accepts up to 400 000 characters of data URL.
 */
export const LOGO_IMAGE: ShrinkOptions = {
  steps: [
    [512, 0.9],
    [384, 0.9],
    [256, 0.9],
  ],
  fallback: 'image/png',
  maxChars: 390_000,
};
