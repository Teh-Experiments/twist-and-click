import { TestBed } from '@angular/core/testing';
import { mockService } from '../../../testing/providers';
import { recap } from '../../../testing/recaps.fixtures';
import { RecapPublishService } from './recap-publish.service';
import { RecapUploadService } from './recap-upload.service';
import { RecapVideoService } from './recap-video.service';

describe('RecapPublishService', () => {
  const small = new Blob(['small']);
  const file = new File(['x'], 'class.mp4');

  function setup() {
    const video = mockService(RecapVideoService, { prepare: small, poster: 'data:image/jpeg,x' });
    const upload = mockService(RecapUploadService, { send: recap() });
    TestBed.configureTestingModule({
      providers: [RecapPublishService, video.provider, upload.provider],
    });
    return {
      service: TestBed.inject(RecapPublishService),
      video: video.mock,
      upload: upload.mock,
    };
  }

  /** Whether the browser would ask before leaving the page. */
  function asksToLeave(): boolean {
    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  }

  it('shrinks, takes a still and sends, saying how far it is', async () => {
    const release = vi.fn();
    vi.stubGlobal('navigator', { wakeLock: { request: vi.fn().mockResolvedValue({ release }) } });
    const { service, video, upload } = setup();
    const steps: string[] = [];
    const note = () => steps.push(`${service.step()} ${service.percent()} ${asksToLeave()}`);
    video.prepare.mockImplementation(async (_f: File, progress: (n: number) => void) => {
      progress(0.555);
      note();
      return small;
    });
    upload.send.mockImplementation(
      async (_id: number, _v: Blob, _d: object, progress: (n: number) => void) => {
        progress(0.2);
        note();
        progress(1);
        note();
        return recap();
      },
    );
    expect((await service.publish(100, file, 'Note')).id).toBe(5);
    expect(steps).toEqual(['shrinking 55 true', 'sending 20 true', 'finishing 100 true']);
    expect(upload.send.mock.calls[0].slice(0, 3)).toEqual([
      100,
      small,
      { note: 'Note', poster: 'data:image/jpeg,x' },
    ]);
    expect(service.step()).toBe('idle');
    expect(asksToLeave()).toBe(false);
    await Promise.resolve();
    vi.unstubAllGlobals();
  });

  it('stops when cancelled', async () => {
    const { service, upload, video } = setup();
    service.cancel();
    video.prepare.mockImplementation(async () => {
      service.cancel();
      return small;
    });
    await expect(service.publish(100, file, null)).rejects.toMatchObject({ name: 'AbortError' });
    expect(upload.send).not.toHaveBeenCalled();
    expect(service.step()).toBe('idle');
  });
});
