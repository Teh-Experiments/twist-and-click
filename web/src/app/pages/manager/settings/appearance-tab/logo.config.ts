import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { shrinkImage } from '../../../shared/shrink-image.utils';

/** The API accepts up to 400 000 characters of data URL. */
export const MAX_LOGO_CHARS = 390_000;

/** Prepares an uploaded logo so it is small enough to store with the school's settings. */
@Injectable({ providedIn: 'root' })
export class LogoImageService {
  private readonly document = inject(DOCUMENT);

  /** At most 512 px on its longest side, as WebP, or PNG where the browser cannot write WebP. */
  shrink(file: File): Promise<string> {
    return shrinkImage(this.document, file, {
      steps: [
        [512, 0.9],
        [384, 0.9],
        [256, 0.9],
      ],
      fallback: 'image/png',
      maxChars: MAX_LOGO_CHARS,
    });
  }
}
