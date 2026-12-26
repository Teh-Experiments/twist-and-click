import { TestBed } from '@angular/core/testing';
import { MAX_POSTER_CHARS, PosterImageService } from './poster-image.service';

describe('PosterImageService', () => {
  let service: PosterImageService;
  let urls: string[];
  let sizes: [number, number][];

  beforeEach(() => {
    urls = [];
    sizes = [];
    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 3000, height: 2000 }));
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage: vi.fn(),
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(function (
      this: HTMLCanvasElement,
    ) {
      sizes.push([this.width, this.height]);
      return urls.shift() ?? 'data:image/webp;base64,AAAA';
    });
    service = TestBed.inject(PosterImageService);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const file = (type: string) => new File(['x'], 'poster', { type });

  it('refuses files that are not PNG, JPEG or WebP', async () => {
    await expect(service.shrink(file('image/gif'))).rejects.toThrow('type');
  });

  it('shrinks the longest side to 1200 px as WebP', async () => {
    expect(await service.shrink(file('image/jpeg'))).toBe('data:image/webp;base64,AAAA');
    expect(sizes[0]).toEqual([1200, 800]);
  });

  it('writes JPEG where the browser cannot write WebP', async () => {
    urls = ['data:image/png;base64,A', 'data:image/jpeg;base64,BBBB'];
    expect(await service.shrink(file('image/png'))).toBe('data:image/jpeg;base64,BBBB');
  });

  it('tries lower quality and smaller sizes, then gives up', async () => {
    const big = 'data:image/webp;' + 'x'.repeat(MAX_POSTER_CHARS);
    urls = [big, big, big, 'data:image/webp;small'];
    expect(await service.shrink(file('image/webp'))).toBe('data:image/webp;small');
    expect(sizes.map((s) => s[0])).toEqual([1200, 1200, 1000, 800]);
    urls = [big, big, big, big];
    await expect(service.shrink(file('image/webp'))).rejects.toThrow('size');
  });
});
