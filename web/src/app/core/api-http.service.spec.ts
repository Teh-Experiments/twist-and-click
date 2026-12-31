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
