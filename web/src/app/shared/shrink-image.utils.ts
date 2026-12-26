/** How far to shrink an image, from the best to the smallest. */
export interface ShrinkOptions {
  /** The longest side in px, and the quality, of each try. */
  steps: [max: number, quality: number][];
  /** Where the browser cannot write WebP. */
  fallback: 'image/png' | 'image/jpeg';
  maxChars: number;
}

/**
 * A chosen image as a WebP data URL of at most `maxChars`, tried at smaller
 * sizes until it fits; it is never enlarged. Rejects files that are not PNG,
 * JPEG or WebP ("type"), and images that stay too large ("size").
 */
export async function shrinkImage(
  document: Document,
  file: File,
  { steps, fallback, maxChars }: ShrinkOptions,
): Promise<string> {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error('type');
  const bitmap = await createImageBitmap(file);
  for (const [max, quality] of steps) {
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    let url = canvas.toDataURL('image/webp', quality);
    if (!url.startsWith('data:image/webp')) url = canvas.toDataURL(fallback, quality);
    if (url.length <= maxChars) return url;
  }
  throw new Error('size');
}
