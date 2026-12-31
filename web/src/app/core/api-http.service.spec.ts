import { HttpErrorResponse } from '@angular/common/http';
import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { itCalls } from '../../testing/api-calls';
import { provideTestApp } from '../../testing/providers';
import { ApiHttpService } from './api-http.service';

describe('ApiHttpService', () => {
  itCalls(ApiHttpService, [
    ['get', (h) => h.get('manager/rooms', { usage: true }), 'GET', 'manager/rooms?usage=1'],
    ['post', (h) => h.post('manager/rooms', { name: 'A' }), 'POST', 'manager/rooms', { name: 'A' }],
    ['post without a body', (h) => h.post('notices/seen'), 'POST', 'notices/seen', {}],
    [
      'put',
      (h) => h.put('manager/rooms/1', { name: 'B' }),
      'PUT',
      'manager/rooms/1',
      { name: 'B' },
    ],
    [
      'put without a body',
      (h) => h.put('student/board/1/interest'),
      'PUT',
      'student/board/1/interest',
      {},
    ],
    [
      'patch',
      (h) => h.patch('manager/visitors/1', { price: 1 }),
      'PATCH',
      'manager/visitors/1',
      { price: 1 },
    ],
    [
      'delete, leaving out what is no',
      (h) => h.delete('manager/holidays/1', { notify: false, other: undefined }),
      'DELETE',
      'manager/holidays/1',
    ],
    [
      'delete with a password',
      (h) => h.deleteWithPassword('manager/system/demo-data', 'x'),
      'DELETE',
      'manager/system/demo-data',
      { current_password: 'x' },
    ],
  ]);

  describe('the same change again', () => {
    function start() {
      TestBed.configureTestingModule({ providers: [provideTestApp()] });
      return {
        api: TestBed.inject(ApiHttpService),
        calls: TestBed.inject(HttpTestingController),
      };
    }

    it('is sent once while the first is on its way, and both get its answer', async () => {
      const { api, calls } = start();
      const both = [
        api.post('badges/1/awards', { ids: [1] }),
        api.post('badges/1/awards', { ids: [1] }),
      ];
      calls.expectOne('api/badges/1/awards').flush({ id: 7 });
      expect(await Promise.all(both)).toEqual([{ id: 7 }, { id: 7 }]);

      // Answered: this time it is meant.
      const again = api.post('badges/1/awards', { ids: [1] });
      calls.expectOne('api/badges/1/awards').flush({ id: 8 });
      expect(await again).toEqual({ id: 8 });
    });

    it('can be tried again once it has failed', async () => {
      const { api, calls } = start();
      const both = [api.put('rooms/1'), api.put('rooms/1')];
      calls.expectOne('api/rooms/1').error(new ProgressEvent('error'));
      expect((await Promise.allSettled(both)).map((r) => r.status)).toEqual([
        'rejected',
        'rejected',
      ]);
      void api.put('rooms/1');
      calls.expectOne('api/rooms/1');
    });

    it('is another one when something else was asked of it in between, or it says something else', () => {
      const { api, calls } = start();
      void api.put('alerts/1', { on: true });
      void api.put('alerts/1', { on: false });
      void api.put('alerts/1', { on: true });
      expect(calls.match('api/alerts/1').map((c) => c.request.body.on)).toEqual([
        true,
        false,
        true,
      ]);
      void api.post('visits', { name: 'A' });
      void api.post('visits', { name: 'B' });
      expect(calls.match('api/visits')).toHaveLength(2);
      void api.get('visits');
      void api.get('visits');
      expect(calls.match('api/visits')).toHaveLength(2);
    });
  });

  it('sends every file, since two of them look the same from outside', () => {
    TestBed.configureTestingModule({ providers: [provideTestApp()] });
    const api = TestBed.inject(ApiHttpService);
    void api.post('manager/import', new FormData());
    void api.post('manager/import', new FormData());
    expect(TestBed.inject(HttpTestingController).match('api/manager/import')).toHaveLength(2);
  });

  describe('download', () => {
    function start() {
      TestBed.configureTestingModule({ providers: [provideTestApp()] });
      const file = TestBed.inject(ApiHttpService).download('copies/1/download', { a: 1 });
      const call = TestBed.inject(HttpTestingController).expectOne('api/copies/1/download');
      return { file, call };
    }

    it('posts what the server asks for and hands on the file', async () => {
      const { file, call } = start();
      expect(call.request.method).toBe('POST');
      expect(call.request.body).toEqual({ a: 1 });
      call.flush(new Blob(['copy']));
      expect(await (await file).text()).toBe('copy');
    });

    it('reads a refusal as JSON, like any other call, so a form can show it', async () => {
      const { file, call } = start();
      const refusal = { message: 'Wrong.', errors: { current_password: ['Wrong.'] } };
      call.flush(new Blob([JSON.stringify(refusal)]), { status: 422, statusText: 'Unprocessable' });
      const err = await file.catch((e: unknown) => e);
      expect(err).toBeInstanceOf(HttpErrorResponse);
      expect((err as HttpErrorResponse).status).toBe(422);
      expect((err as HttpErrorResponse).error).toEqual(refusal);
    });

    it('keeps the status of an answer that is not JSON', async () => {
      const { file, call } = start();
      call.flush(new Blob(['<html>']), { status: 500, statusText: 'Server Error' });
      const err = (await file.catch((e: unknown) => e)) as HttpErrorResponse;
      expect([err.status, err.error]).toEqual([500, null]);
    });

    it('hands on a failure that has no body to read', async () => {
      const { file, call } = start();
      call.error(new ProgressEvent('error'));
      const err = (await file.catch((e: unknown) => e)) as HttpErrorResponse;
      expect(err.status).toBe(0);
    });
  });
});
