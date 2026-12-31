/**
 * Stands in for the browser's canvas, which the test browser lacks: every
 * image picked has the given size. `sizes` are those it was drawn at, and
 * `urls` what the next ones come out as (a small WebP when it runs out).
 */
export function stubImages(width = 3000, height = 1500) {
  const sizes: [number, number][] = [];
  const urls: string[] = [];
  vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width, height }));
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    drawImage: vi.fn(),
  } as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(function (
    this: HTMLCanvasElement,
  ) {
    sizes.push([this.width, this.height]);
    return urls.shift() ?? 'data:image/webp;base64,AA';
  });
  return { sizes, urls };
}
