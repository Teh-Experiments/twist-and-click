import { HttpErrorResponse } from '@angular/common/http';
import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { itCalls } from '../../testing/api-calls';
import { provideTestApp } from '../../testing/providers';
import { ManagerHttpService } from './manager-http.service';

describe('ManagerHttpService', () => {
  itCalls(ManagerHttpService, [
    ['get', (h) => h.get('rooms', { usage: '1' }), 'GET', 'rooms?usage=1'],
    ['post', (h) => h.post('rooms', { name: 'A' }), 'POST', 'rooms', { name: 'A' }],
    ['put', (h) => h.put('rooms/1', { name: 'B' }), 'PUT', 'rooms/1', { name: 'B' }],
    ['patch', (h) => h.patch('rooms/1', { name: 'C' }), 'PATCH', 'rooms/1', { name: 'C' }],
    ['delete', (h) => h.delete('rooms/1'), 'DELETE', 'rooms/1'],
    [
      'delete with a body',
      (h) => h.delete('copies/1', { current_password: 'x' }),
      'DELETE',
      'copies/1',
      { current_password: 'x' },
    ],
  ]);

  describe('download', () => {
    function start() {
      TestBed.configureTestingModule({ providers: [provideTestApp()] });
      const file = TestBed.inject(ManagerHttpService).download('copies/1/download', { a: 1 });
      const call = TestBed.inject(HttpTestingController).expectOne('api/manager/copies/1/download');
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
