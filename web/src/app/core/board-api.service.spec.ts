import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { BoardApiService } from './board-api.service';

describe('BoardApiService', () => {
  const CALLS: [string, (a: BoardApiService) => Promise<unknown>, string, string, unknown][] = [
    ['board', (a) => a.board(), 'GET', '', null],
    ['options', (a) => a.options(), 'GET', '/options', null],
    [
      'post',
      (a) => a.post({ kind: 'class', role: 'leader' }),
      'POST',
      '',
      { kind: 'class', role: 'leader' },
    ],
    ['takeDown', (a) => a.takeDown(4), 'DELETE', '/4', null],
    ['interested', (a) => a.interested(4), 'PUT', '/4/interest', {}],
    ['notInterested', (a) => a.notInterested(4), 'DELETE', '/4/interest', null],
    ['answer', (a) => a.answer(9, true), 'PUT', '/interests/9', { accept: true }],
  ];

  it.each(CALLS)('%s', async (_name, run, method, url, body) => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const http = TestBed.inject(HttpTestingController);
    const result = run(TestBed.inject(BoardApiService));
    const req = http.expectOne(`api/student/board${url}`);
    expect(req.request.method).toBe(method);
    expect(req.request.body).toEqual(body);
    req.flush({ ok: true });
    expect(await result).toEqual({ ok: true });
    http.verify();
  });
});
