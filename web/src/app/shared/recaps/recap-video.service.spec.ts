import { TestBed } from '@angular/core/testing';
import { RecapVideoService, shrunkSize } from './recap-video.service';

/** A stand-in for Mediabunny: jsdom has no video encoder. */
function library(over: {
  video?: { codec?: string } | null;
  audio?: string | null;
  format?: 'mp4' | 'mov' | 'webm';
  seconds?: number;
  canEncode?: boolean;
  discarded?: { reason: string; track: { type: string } }[];
  execute?: () => Promise<void>;
  bytes?: number;
}) {
  class Mp4InputFormat {}
  class QuickTimeInputFormat {}
  const formats = { mp4: new Mp4InputFormat(), mov: new QuickTimeInputFormat(), webm: {} };
  const seen = { size: {} as object, cancelled: false, disposed: false };
  const video = over.video === undefined ? {} : over.video;
  class Input {
    getPrimaryVideoTrack = async () =>
      video && {
        getCodec: async () => video.codec ?? 'avc',
        getDisplayWidth: async () => 1080,
        getDisplayHeight: async () => 1920,
      };
    getPrimaryAudioTrack = async () =>
      over.audio !== null && { getCodec: async () => over.audio ?? 'aac' };
    computeDuration = async () => over.seconds ?? 10;
    getFormat = async () => formats[over.format ?? 'mp4'];
    dispose = () => (seen.disposed = true);
  }
  const conversion = {
    isValid: true,
    discardedTracks: over.discarded ?? [],
    onProgress: undefined as undefined | ((n: number) => void),
    execute: async () => {
      conversion.onProgress?.(0.5);
      await over.execute?.();
    },
    cancel: async () => void (seen.cancelled = true),
  };
  const module = {
    Input,
    Mp4InputFormat,
    QuickTimeInputFormat,
    BlobSource: class {},
    Output: class {},
    Mp4OutputFormat: class {},
    Quality: class {},
    BufferTarget: class {
      buffer = new ArrayBuffer(over.bytes ?? 1000);
    },
    canEncodeVideo: async (_codec: string, size: object) => {
      seen.size = size;
      return over.canEncode ?? true;
    },
    Conversion: { init: async () => conversion },
  };
  return { module, seen };
}

/** A file of this many bytes without holding them. */
function file(size: number): File {
  const f = new File(['x'], 'class.mp4', { type: 'video/mp4' });
  Object.defineProperty(f, 'size', { value: size });
  return f;
}

describe('RecapVideoService', () => {
  const BIG = 50_000_000;
  const stop = () => new AbortController();

  function setup(over: Parameters<typeof library>[0] = {}) {
    const { module, seen } = library(over);
    const service = TestBed.inject(RecapVideoService);
    vi.spyOn(service as unknown as { load(): unknown }, 'load').mockResolvedValue(module);
    return { service, seen };
  }

  beforeEach(() => vi.stubGlobal('VideoEncoder', class {}));
  afterEach(() => vi.unstubAllGlobals());

  it('makes a big video smaller, at 720 on its short side', async () => {
    const { service, seen } = setup();
    const progress = vi.fn();
    const out = await service.prepare(file(BIG), progress, stop().signal);
    expect(out.size).toBe(1000);
    expect(out.type).toBe('video/mp4');
    expect(seen.size).toEqual({ width: 720, height: 1280 });
    expect(progress).toHaveBeenCalledWith(0.5);
    expect(seen.disposed).toBe(true);
  });

  it('sends a video that is small already as it is, or when converting makes it bigger', async () => {
    const light = file(3_000_000);
    expect(await setup().service.prepare(light, vi.fn(), stop().signal)).toBe(light);
    // 50 bytes in a tenth of a millisecond: a high bit rate.
    const dense = file(50);
    const { service } = setup({ bytes: 100, seconds: 0.0001, format: 'mov', audio: null });
    expect(await service.prepare(dense, vi.fn(), stop().signal)).toBe(dense);
  });

  it('takes the original where the browser cannot convert, if every phone plays it', async () => {
    const original = file(BIG);
    const run = (over: Parameters<typeof library>[0], f = original) =>
      setup(over).service.prepare(f, vi.fn(), stop().signal);
    expect(await run({ canEncode: false })).toBe(original);
    const lost = [{ reason: 'no_encodable_target_codec', track: { type: 'audio' } }];
    expect(await run({ discarded: lost })).toBe(original);
    expect(await run({ execute: () => Promise.reject(new Error('encoder')) })).toBe(original);
    await expect(run({ canEncode: false }, file(300_000_000))).rejects.toMatchObject({
      problem: 'too_big',
    });
    await expect(run({ canEncode: false, video: { codec: 'hevc' } })).rejects.toMatchObject({
      problem: 'browser',
    });
    vi.stubGlobal('VideoEncoder', undefined);
    Reflect.deleteProperty(globalThis, 'VideoEncoder');
    await expect(run({ format: 'webm' })).rejects.toMatchObject({ problem: 'browser' });
  });

  it('says no to files that are not videos and to long ones', async () => {
    const run = (over: Parameters<typeof library>[0]) =>
      setup(over).service.prepare(file(BIG), vi.fn(), stop().signal);
    await expect(run({ video: null })).rejects.toMatchObject({ problem: 'unreadable' });
    await expect(run({ seconds: 301 })).rejects.toMatchObject({ problem: 'too_long' });
  });

  it('stops the conversion when cancelled', async () => {
    const abort = stop();
    const { service, seen } = setup({
      execute: async () => {
        abort.abort();
        throw new Error('cancelled');
      },
    });
    await expect(service.prepare(file(BIG), vi.fn(), abort.signal)).rejects.toMatchObject({
      name: 'AbortError',
    });
    expect(seen.cancelled).toBe(true);
  });

  describe('poster', () => {
    /** Plays the part of the browser's video element. */
    function element(works: boolean) {
      const el = document.createElement('video');
      const create = document.createElement.bind(document);
      vi.spyOn(document, 'createElement').mockImplementation((tag: string) =>
        tag === 'video' ? el : create(tag),
      );
      vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:x');
      vi.spyOn(URL, 'revokeObjectURL').mockReturnValue();
      Object.defineProperties(el, {
        videoWidth: { value: 1280 },
        videoHeight: { value: 720 },
        duration: { value: 60 },
        currentTime: { set: () => setTimeout(() => el.dispatchEvent(new Event('seeked'))) },
        src: {
          set: () => setTimeout(() => el.dispatchEvent(new Event(works ? 'loadeddata' : 'error'))),
        },
      });
    }

    afterEach(() => vi.restoreAllMocks());

    it('draws a still 640 wide', async () => {
      element(true);
      const draw = vi.fn();
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
        drawImage: draw,
      } as never);
      vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(
        'data:image/jpeg;base64,x',
      );
      const service = TestBed.inject(RecapVideoService);
      expect(await service.poster(new Blob())).toBe('data:image/jpeg;base64,x');
      expect(draw.mock.calls[0].slice(3)).toEqual([640, 360]);
    });

    it('goes without one when the browser cannot show the video', async () => {
      element(false);
      expect(await TestBed.inject(RecapVideoService).poster(new Blob())).toBeNull();
    });
  });
});

describe('shrunkSize', () => {
  it('never makes a video larger, and keeps the numbers even', () => {
    expect(shrunkSize(1920, 1080)).toEqual({ width: 1280, height: 720 });
    expect(shrunkSize(640, 353)).toEqual({ width: 640, height: 354 });
  });
});
