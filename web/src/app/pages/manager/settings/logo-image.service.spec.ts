import { TestBed } from '@angular/core/testing';
import { LogoImageService, MAX_LOGO_CHARS } from './logo-image.service';

describe('LogoImageService', () => {
  let service: LogoImageService;
  let urls: string[];
  let sizes: [number, number][];

  beforeEach(() => {
    urls = [];
    sizes = [];
    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 1024, height: 512 }));
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage: vi.fn(),
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(function (
      this: HTMLCanvasElement,
    ) {
      sizes.push([this.width, this.height]);
      return urls.shift() ?? 'data:image/webp;base64,AAAA';
    });
    service = TestBed.inject(LogoImageService);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const file = (type: string) => new File(['x'], 'logo', { type });

  it('refuses files that are not PNG, JPEG or WebP', async () => {
    await expect(service.shrink(file('image/gif'))).rejects.toThrow('type');
  });

  it('shrinks the longest side to 512 px as WebP', async () => {
    expect(await service.shrink(file('image/png'))).toBe('data:image/webp;base64,AAAA');
    expect(sizes[0]).toEqual([512, 256]);
  });

  it('writes PNG where the browser cannot write WebP', async () => {
    urls = ['data:image/png;base64,A', 'data:image/png;base64,BBBB'];
    expect(await service.shrink(file('image/jpeg'))).toBe('data:image/png;base64,BBBB');
  });

  it('tries smaller sizes, then gives up', async () => {
    const big = 'data:image/webp;' + 'x'.repeat(MAX_LOGO_CHARS);
    urls = [big, big, 'data:image/webp;small'];
    expect(await service.shrink(file('image/webp'))).toBe('data:image/webp;small');
    expect(sizes.map((s) => s[0])).toEqual([512, 384, 256]);
    urls = [big, big, big];
    await expect(service.shrink(file('image/webp'))).rejects.toThrow('size');
  });
});
