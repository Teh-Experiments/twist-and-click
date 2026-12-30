import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { provideTestApp } from '../../testing/providers';
import { recap, recapsList } from '../../testing/recaps.fixtures';
import { RecapsApiService } from './recaps-api.service';

describe('RecapsApiService', () => {
  function setup() {
    TestBed.configureTestingModule({ providers: [provideTestApp()] });
    return {
      api: TestBed.inject(RecapsApiService),
      http: TestBed.inject(HttpTestingController),
    };
  }

  it('reads the list, marks it seen, and changes or deletes one', async () => {
    const { api, http } = setup();
    const list = api.list();
    http.expectOne('api/recaps').flush(recapsList());
    expect((await list).data[0].id).toBe(5);

    const seen = api.seen();
    http.expectOne({ method: 'POST', url: 'api/recaps/seen' }).flush({ seen_at: 'now' });
    expect((await seen).seen_at).toBe('now');

    const note = api.setNote(100, 'New', 'Old');
    const put = http.expectOne({ method: 'PUT', url: 'api/sessions/100/note' });
    expect(put.request.body).toEqual({ note: 'New', was: 'Old' });
    put.flush({ data: recap({ note: 'New' }) });
    expect((await note).data?.note).toBe('New');

    const gone = api.remove(5);
    http.expectOne({ method: 'DELETE', url: 'api/recaps/5' }).flush(null);
    await gone;
  });

  it('sends a video as raw pieces between a start and a finish', async () => {
    const { api, http } = setup();
    const start = api.start(100, 9, 'Note');
    const post = http.expectOne('api/sessions/100/recap');
    expect(post.request.body).toEqual({ size: 9, note: 'Note' });
    post.flush({ id: 5, received: 0 });
    await start;

    const bytes = new Blob(['abc']);
    const cancelled = new AbortController();
    const piece = api.piece(5, 6, bytes, cancelled.signal);
    const put = http.expectOne('api/recaps/5/pieces?at=6');
    expect(put.request.body).toBe(bytes);
    expect(put.request.headers.get('Content-Type')).toBe('application/octet-stream');
    put.flush({ received: 9 });
    expect((await piece).received).toBe(9);

    const stopped = api.piece(5, 9, bytes, cancelled.signal);
    const second = http.expectOne('api/recaps/5/pieces?at=9');
    cancelled.abort();
    await expect(stopped).rejects.toThrow();
    expect(second.cancelled).toBe(true);

    const finish = api.finish(5, 'data:image/jpeg;base64,x');
    http.expectOne('api/recaps/5/finish').flush({ data: recap() });
    expect((await finish).data.id).toBe(5);
  });
});
