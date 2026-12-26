import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';
import { Recap } from '../../core/models/recap.model';
import { RecapUploadService } from './recap-upload.service';
import { RecapVideoService } from './recap-video.service';

/** What is going on: nothing, making the video smaller, sending it, or the server checking it. */
export type PublishStep = 'idle' | 'shrinking' | 'sending' | 'finishing';

/**
 * Publishing a recap from start to end: shrink, take a still, send. While it
 * runs the screen is kept on and closing the page asks first. Provided by the
 * dialog, one for each.
 */
@Injectable()
export class RecapPublishService {
  private readonly video = inject(RecapVideoService);
  private readonly upload = inject(RecapUploadService);
  private readonly window = inject(DOCUMENT).defaultView!;

  readonly step = signal<PublishStep>('idle');
  /** Of the current step, from 0 to 100. */
  readonly percent = signal(0);
  private stop: AbortController | null = null;

  async publish(sessionId: number, file: File, note: string | null): Promise<Recap> {
    this.stop = new AbortController();
    const signal = this.stop.signal;
    const progress = (share: number) => this.percent.set(Math.floor(share * 100));
    const ask = (event: BeforeUnloadEvent) => event.preventDefault();
    this.window.addEventListener('beforeunload', ask);
    const lock = this.keepScreenOn();
    try {
      this.begin('shrinking');
      const video = await this.video.prepare(file, progress, signal);
      const poster = await this.video.poster(video);
      signal.throwIfAborted();
      this.begin('sending');
      return await this.upload.send(
        sessionId,
        video,
        { note, poster },
        (share) => {
          progress(share);
          if (share >= 1) this.step.set('finishing');
        },
        signal,
      );
    } finally {
      this.window.removeEventListener('beforeunload', ask);
      void lock.then((l) => l?.release());
      this.stop = null;
      this.begin('idle');
    }
  }

  cancel(): void {
    this.stop?.abort();
  }

  private begin(step: PublishStep): void {
    this.step.set(step);
    this.percent.set(0);
  }

  /** Phones that sleep stop both the conversion and the upload. */
  private async keepScreenOn(): Promise<WakeLockSentinel | null> {
    try {
      return await this.window.navigator.wakeLock.request('screen');
    } catch {
      // Not in this browser, or in battery saving.
      return null;
    }
  }
}
