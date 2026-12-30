import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Recap } from '../../core/models/recap.model';
import { RecapsApiService } from '../../core/recaps-api.service';

export const PIECE = 2 * 1024 * 1024;
const SMALLEST_PIECE = 128 * 1024;
/** Seconds to wait after each failure in a row, about two minutes in all. */
const WAITS = [1, 2, 4, 8, 15, 30, 60];

/** A real "no", such as a session that ended, will not change by asking again. */
function isFinal(err: unknown): boolean {
  const status = err instanceof HttpErrorResponse ? err.status : 0;
  return status >= 400 && status < 500 && status !== 408 && status !== 429;
}

/**
 * Sends a video in small pieces, so the hosting's upload limit does not
 * matter: a piece refused as too large is halved. A lost connection waits and
 * goes on where the server says it stopped.
 */
@Injectable({ providedIn: 'root' })
export class RecapUploadService {
  private readonly api = inject(RecapsApiService);

  protected wait(seconds: number, signal: AbortSignal): Promise<void> {
    signal.throwIfAborted();
    return new Promise((resolve, reject) => {
      const stop = () => {
        clearTimeout(timer);
        reject(signal.reason);
      };
      const timer = setTimeout(() => {
        signal.removeEventListener('abort', stop);
        resolve();
      }, seconds * 1000);
      signal.addEventListener('abort', stop, { once: true });
    });
  }

  async send(
    sessionId: number,
    video: Blob,
    details: { note: string | null; poster: string | null },
    progress: (share: number) => void,
    signal: AbortSignal,
  ): Promise<Recap> {
    const { id } = await this.api.start(sessionId, video.size, details.note);
    try {
      await this.sendPieces(id, video, progress, signal);
      signal.throwIfAborted();
    } catch (err) {
      // Nobody will go on with it; what fails to be deleted now goes with the daily cleanup.
      this.api.remove(id).catch(() => undefined);
      throw err;
    }
    return this.finish(id, details.poster, signal);
  }

  /**
   * Asks again when the answer is lost: the video may be published already,
   * in the place of the one before it, so from here on it is never removed.
   */
  private async finish(id: number, poster: string | null, signal: AbortSignal): Promise<Recap> {
    for (let failures = 0; ;) {
      try {
        return (await this.api.finish(id, poster)).data;
      } catch (err) {
        if (isFinal(err) || failures >= WAITS.length) throw err;
        await this.wait(WAITS[failures++], signal);
      }
    }
  }

  private async sendPieces(
    id: number,
    video: Blob,
    progress: (share: number) => void,
    signal: AbortSignal,
  ): Promise<void> {
    let size = PIECE;
    let failures = 0;
    for (let at = 0; at < video.size;) {
      signal.throwIfAborted();
      try {
        const { received } = await this.api.piece(id, at, video.slice(at, at + size), signal);
        if (received <= at) throw new Error('nothing arrived');
        at = received;
        failures = 0;
        progress(at / video.size);
      } catch (err) {
        // Cancelling makes the request fail too: that is no failure to try again or explain.
        signal.throwIfAborted();
        const status = err instanceof HttpErrorResponse ? err.status : 0;
        if (status === 413 && size > SMALLEST_PIECE) {
          size /= 2;
          continue;
        }
        if (isFinal(err) || failures >= WAITS.length) throw err;
        await this.wait(WAITS[failures++], signal);
      }
    }
  }
}
