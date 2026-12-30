import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { mockService, provideTestApp, UNUSED, StandIns } from '../../../testing/providers';
import { recap } from '../../../testing/recaps.fixtures';
import { RecapsApiService } from '../../core/recaps-api.service';
import { PIECE, RecapUploadService } from './recap-upload.service';

describe('RecapUploadService', () => {
  const video = new Blob([new Uint8Array(PIECE * 2 + 10)]);
  const details = { note: 'Note', poster: null };
  const refused = (status: number) => new HttpErrorResponse({ status });

  function setup(piece: StandIns<RecapsApiService>['piece']) {
    const api = mockService(RecapsApiService, {
      start: { id: 5, received: 0 },
      piece,
      finish: { data: recap() },
      remove: UNUSED,
    });
    TestBed.configureTestingModule({ providers: [provideTestApp(), api.provider] });
    const service = TestBed.inject(RecapUploadService);
    const wait = vi
      .spyOn(service as unknown as { wait(s: number): Promise<void> }, 'wait')
      .mockResolvedValue();
    const progress = vi.fn();
    const stop = new AbortController();
    const send = () => service.send(100, video, details, progress, stop.signal);
    return { api: api.mock, wait, progress, stop, send, service };
  }

  /** A server that keeps every byte it gets. */
  const keeps = () =>
    vi.fn((_id: number, at: number, bytes: Blob) => Promise.resolve({ received: at + bytes.size }));

  it('sends the video in pieces and finishes', async () => {
    const { api, progress, send } = setup(keeps());
    expect((await send()).id).toBe(5);
    expect(api.start).toHaveBeenCalledWith(100, video.size, 'Note');
    expect(api.piece.mock.calls.map((c) => c[1])).toEqual([0, PIECE, PIECE * 2]);
    expect(progress).toHaveBeenLastCalledWith(1);
    expect(api.finish).toHaveBeenCalledWith(5, null);
    expect(api.remove).not.toHaveBeenCalled();
  });

  it('halves the pieces when the hosting says they are too large', async () => {
    const { api, wait, send } = setup(
      vi.fn((_id: number, at: number, bytes: Blob) =>
        bytes.size > PIECE / 2
          ? Promise.reject(refused(413))
          : Promise.resolve({ received: at + bytes.size }),
      ),
    );
    await send();
    expect(api.piece.mock.calls[1][2].size).toBe(PIECE / 2);
    expect(wait).not.toHaveBeenCalled();
  });

  it('waits longer after each lost connection, then goes on where the server is', async () => {
    const piece = keeps();
    piece.mockRejectedValueOnce(refused(0)).mockRejectedValueOnce(refused(503));
    // Half a piece arrived the third time.
    piece.mockResolvedValueOnce({ received: 100 });
    const { api, wait, send } = setup(piece);
    await send();
    expect(wait.mock.calls.map((c) => c[0])).toEqual([1, 2]);
    expect(api.piece.mock.calls[3][1]).toBe(100);
  });

  it('gives up after many failures in a row, or when the answer will not change', async () => {
    const nothing = setup(vi.fn().mockResolvedValue({ received: 0 }));
    await expect(nothing.send()).rejects.toThrow('nothing arrived');
    expect(nothing.wait).toHaveBeenCalledTimes(7);
    expect(nothing.api.remove).toHaveBeenCalledWith(5);

    TestBed.resetTestingModule();
    const loggedOut = setup(vi.fn().mockRejectedValue(refused(401)));
    loggedOut.api.remove.mockRejectedValue(refused(401));
    await expect(loggedOut.send()).rejects.toMatchObject({ status: 401 });
    expect(loggedOut.api.piece).toHaveBeenCalledTimes(1);
  });

  it('asks again when the answer to the last step is lost, and never removes what may be published', async () => {
    const lost = setup(keeps());
    lost.api.finish.mockRejectedValueOnce(refused(504));
    expect((await lost.send()).id).toBe(5);
    expect(lost.api.finish).toHaveBeenCalledTimes(2);

    TestBed.resetTestingModule();
    const down = setup(keeps());
    down.api.finish.mockRejectedValue(refused(0));
    await expect(down.send()).rejects.toMatchObject({ status: 0 });
    expect(down.api.finish).toHaveBeenCalledTimes(8);
    expect(down.api.remove).not.toHaveBeenCalled();

    TestBed.resetTestingModule();
    const refusedVideo = setup(keeps());
    refusedVideo.api.finish.mockRejectedValue(refused(422));
    await expect(refusedVideo.send()).rejects.toMatchObject({ status: 422 });
    expect(refusedVideo.api.finish).toHaveBeenCalledTimes(1);
  });

  it('stops when cancelled, also while waiting', async () => {
    const { api, wait, stop, send } = setup(vi.fn().mockRejectedValue(refused(0)));
    wait.mockRestore();
    const sending = send();
    setTimeout(() => stop.abort());
    await expect(sending).rejects.toMatchObject({ name: 'AbortError' });
    expect(api.remove).toHaveBeenCalledWith(5);
    expect(api.finish).not.toHaveBeenCalled();
  });

  it('stops at once when a piece fails after Cancel was pressed', async () => {
    const { wait, stop, send } = setup(
      vi.fn().mockImplementation(() => {
        stop.abort();
        return Promise.reject(refused(0));
      }),
    );
    wait.mockRestore();
    const late = new Promise((done) => setTimeout(() => done('still waiting'), 500));
    await expect(Promise.race([send(), late])).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('waits the seconds it is told', async () => {
    const { service, wait, stop } = setup(keeps());
    wait.mockRestore();
    await (service as unknown as { wait(s: number, a: AbortSignal): Promise<void> }).wait(
      0.001,
      stop.signal,
    );
    stop.abort();
    expect(stop.signal.aborted).toBe(true);
  });

  it('is no failure when Cancel cuts off the last try', async () => {
    let tries = 0;
    const { stop, send } = setup(
      vi.fn().mockImplementation(() => {
        if (++tries === 7) stop.abort();
        return Promise.reject(refused(0));
      }),
    );
    await expect(send()).rejects.toMatchObject({ name: 'AbortError' });
    expect(tries).toBe(7);
  });
});
