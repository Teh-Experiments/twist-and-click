import { ShrinkOptions } from '../../../../../shared/shrink-image.utils';

/**
 * A poster small enough to keep in the database: at most 1200 px on its
 * longest side, as WebP, or JPEG where the browser cannot write WebP. The API
 * takes up to 600 000 characters of data URL; aim for about 300 KB of image.
 */
export const POSTER_IMAGE: ShrinkOptions = {
  steps: [
    [1200, 0.85],
    [1200, 0.7],
    [1000, 0.7],
    [800, 0.65],
  ],
  fallback: 'image/jpeg',
  maxChars: 420_000,
};
