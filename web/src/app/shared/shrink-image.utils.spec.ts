import { stubImages } from '../../testing/images';
import { shrinkImage } from './shrink-image.utils';

describe('shrinkImage', () => {
  let sizes: [number, number][];
  let urls: string[];

  beforeEach(() => {
    ({ sizes, urls } = stubImages(300, 200));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const shrink = (type: string, maxChars: number) =>
    shrinkImage(new File(['x'], 'image', { type }), {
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
    const big = 'data:image/webp;' + 'x'.repeat(100);
    urls.push(big, 'data:image/webp;small', big, big);
    expect(await shrink('image/webp', 100)).toBe('data:image/webp;small');
    expect(sizes).toEqual([
      [300, 200],
      [150, 100],
    ]);
    await expect(shrink('image/webp', 100)).rejects.toThrow('size');
  });

  it('uses the other format where the browser cannot write WebP', async () => {
    urls.push('data:image/png;base64,A', 'data:image/png;base64,BBBB');
    expect(await shrink('image/jpeg', 1000)).toBe('data:image/png;base64,BBBB');
  });

  it('refuses other files', async () => {
    await expect(shrink('image/svg+xml', 1000)).rejects.toThrow('type');
  });
});
