import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import type { Input, InputVideoTrack } from 'mediabunny';

/** The API's own limits for a recap. */
export const MAX_SECONDS = 300;
export const MAX_BYTES = 200_000_000;

/** 720p at 2.5 Mbps: about 20 MB a minute. */
const SHORT_SIDE = 720;
const BITRATE = 2_500_000;
/** The API takes up to 400 000 characters of data URL for the still. */
const POSTER_WIDTH = 640;

/** Why a video cannot be a recap; each has its sentence in recaps.problems. */
export type VideoProblem = 'unreadable' | 'too_long' | 'too_big' | 'browser';

export class VideoError extends Error {
  constructor(readonly problem: VideoProblem) {
    super(problem);
  }
}

type Mediabunny = typeof import('mediabunny');

/**
 * Gets a video ready to be a recap, in the browser: 720p H.264 in an MP4,
 * which every phone and computer plays. The conversion uses the browser's own
 * video encoder through Mediabunny, loaded only here. Where the browser cannot
 * convert, the original is taken if it is H.264 already.
 */
@Injectable({ providedIn: 'root' })
export class RecapVideoService {
  private readonly document = inject(DOCUMENT);

  protected load(): Promise<Mediabunny> {
    return import('mediabunny');
  }

  /** The video to send. Rejects with a VideoError, or an AbortError when `signal` stops it. */
  async prepare(file: File, progress: (share: number) => void, signal: AbortSignal): Promise<Blob> {
    const m = await this.load();
    const input = new m.Input({ source: new m.BlobSource(file), formats: m.ALL_FORMATS });
    try {
      const track = await this.check(input);
      const usable = await this.usableAsIs(m, input, track);
      const seconds = await input.computeDuration();
      // Already small, such as what iPhones hand over from the photo library.
      if (usable && (file.size * 8) / seconds < BITRATE * 1.4) return file;
      const small = await this.convert(m, input, track, progress, signal);
      // A low quality original can come out bigger than it went in.
      if (small) return usable && file.size <= small.size ? file : small;
      if (!usable) throw new VideoError('browser');
      if (file.size > MAX_BYTES) throw new VideoError('too_big');
      return file;
    } finally {
      input.dispose();
    }
  }

  private async check(input: Input): Promise<InputVideoTrack> {
    let track: InputVideoTrack | null = null;
    let seconds = 0;
    try {
      track = await input.getPrimaryVideoTrack();
      seconds = await input.computeDuration();
    } catch {
      // Not a video, or a kind the library does not know.
    }
    if (!track) throw new VideoError('unreadable');
    if (seconds > MAX_SECONDS) throw new VideoError('too_long');
    return track;
  }

  /** H.264 (with AAC sound, if any) in an MP4 or MOV plays everywhere as it is. */
  private async usableAsIs(m: Mediabunny, input: Input, track: InputVideoTrack): Promise<boolean> {
    const format = await input.getFormat();
    const sound = await input.getPrimaryAudioTrack();
    return (
      (format instanceof m.Mp4InputFormat || format instanceof m.QuickTimeInputFormat) &&
      (await track.getCodec()) === 'avc' &&
      (!sound || (await sound.getCodec()) === 'aac')
    );
  }

  /** The converted video, or null where this browser cannot do it. */
  private async convert(
    m: Mediabunny,
    input: Input,
    track: InputVideoTrack,
    progress: (share: number) => void,
    signal: AbortSignal,
  ): Promise<Blob | null> {
    const size = shrunkSize(await track.getDisplayWidth(), await track.getDisplayHeight());
    // Missing outside https, and in some browsers.
    if (!('VideoEncoder' in globalThis) || !(await m.canEncodeVideo('avc', size))) return null;
    const target = new m.BufferTarget();
    const conversion = await m.Conversion.init({
      input,
      output: new m.Output({
        format: new m.Mp4OutputFormat({ fastStart: 'in-memory' }),
        target,
      }),
      // iPhones add a second sound track that only they play.
      tracks: 'primary',
      video: {
        ...size,
        fit: 'fill',
        codec: 'avc',
        quality: new m.Quality({ bitrate: BITRATE }),
        frameRate: 30,
        forceTranscode: true,
        keyFrameInterval: 2,
      },
      // AAC sound is copied, not encoded again.
      audio: { codec: 'aac' },
      // Leaves out where and with what it was filmed.
      tags: {},
      showWarnings: false,
    });
    const lost = conversion.discardedTracks.some(
      (d) => d.reason !== 'discarded_by_user' && d.track.type !== 'subtitle',
    );
    if (!conversion.isValid || lost) return null;
    conversion.onProgress = progress;
    const stop = () => void conversion.cancel();
    signal.addEventListener('abort', stop);
    try {
      signal.throwIfAborted();
      await conversion.execute();
      return new Blob([target.buffer!], { type: 'video/mp4' });
    } catch {
      signal.throwIfAborted();
      // The encoder gave up half-way, as some phones do: the original may still do.
      return null;
    } finally {
      signal.removeEventListener('abort', stop);
    }
  }

  /** A still from the first second, as a data URL; null when the browser cannot draw one. */
  async poster(video: Blob): Promise<string | null> {
    const el = this.document.createElement('video');
    const url = URL.createObjectURL(video);
    try {
      el.muted = true;
      el.playsInline = true;
      el.preload = 'auto';
      el.src = url;
      await once(el, 'loadeddata');
      const drawn = once(el, 'seeked');
      el.currentTime = Math.min(1, (el.duration || 0) / 2);
      await drawn;
      const canvas = this.document.createElement('canvas');
      canvas.width = Math.min(POSTER_WIDTH, el.videoWidth);
      canvas.height = Math.round((canvas.width * el.videoHeight) / el.videoWidth);
      canvas.getContext('2d')!.drawImage(el, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/jpeg', 0.75);
    } catch {
      return null;
    } finally {
      el.removeAttribute('src');
      URL.revokeObjectURL(url);
    }
  }
}

/** At most 720 on the short side, never larger than it was, in even numbers as H.264 wants. */
export function shrunkSize(width: number, height: number): { width: number; height: number } {
  const scale = Math.min(1, SHORT_SIDE / Math.min(width, height));
  const even = (n: number) => Math.max(2, Math.round((n * scale) / 2) * 2);
  return { width: even(width), height: even(height) };
}

/** Waits for one event of the video, at most 8 seconds. */
function once(el: HTMLVideoElement, name: string): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(name)), 8000);
    el.addEventListener(name, () => (clearTimeout(timer), resolve(null)), { once: true });
    el.addEventListener('error', () => (clearTimeout(timer), reject(new Error(name))), {
      once: true,
    });
  });
}
