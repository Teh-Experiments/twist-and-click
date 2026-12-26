import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { shrinkImage } from '../../../../shared/shrink-image.utils';

/** The API takes up to 600 000 characters of data URL; aim for about 300 KB of image. */
export const MAX_POSTER_CHARS = 420_000;

/** Prepares an event's poster so it is small enough to keep in the database. */
@Injectable({ providedIn: 'root' })
export class PosterImageService {
  private readonly document = inject(DOCUMENT);

  /** At most 1200 px on its longest side, as WebP, or JPEG where the browser cannot write WebP. */
  shrink(file: File): Promise<string> {
    return shrinkImage(this.document, file, {
      steps: [
        [1200, 0.85],
        [1200, 0.7],
        [1000, 0.7],
        [800, 0.65],
      ],
      fallback: 'image/jpeg',
      maxChars: MAX_POSTER_CHARS,
    });
  }
}
