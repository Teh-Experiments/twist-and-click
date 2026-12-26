import { shrinkImage } from './shrink-image.utils';

describe('shrinkImage', () => {
  let sizes: [number, number][];

  beforeEach(() => {
    sizes = [];
    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 300, height: 200 }));
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage: vi.fn(),
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(function (
      this: HTMLCanvasElement,
    ) {
      sizes.push([this.width, this.height]);
      return 'data:image/webp;' + 'x'.repeat(this.width);
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const shrink = (type: string, maxChars: number) =>
    shrinkImage(document, new File(['x'], 'image', { type }), {
      steps: [
        [600, 0.9],
        [150, 0.9],
      ],
      fallback: 'image/png',
      maxChars,
    });

  it('keeps the size of an image that is small already', async () => {
    await shrink('image/png', 1000);
    expect(sizes).toEqual([[300, 200]]);
  });

  it('makes it smaller until it fits, or says it does not', async () => {
    await shrink('image/webp', 200);
    expect(sizes).toEqual([
      [300, 200],
      [150, 100],
    ]);
    await expect(shrink('image/webp', 100)).rejects.toThrow('size');
  });

  it('refuses other files', async () => {
    await expect(shrink('image/svg+xml', 1000)).rejects.toThrow('type');
  });
});
