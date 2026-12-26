import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { provideTestApp } from './providers';

/** A call of an API service, and the request the managers' API must get from it. */
type ApiCall<S> = [
  name: string,
  run: (api: S) => Promise<unknown>,
  method: string,
  /** After api/manager/. */
  url: string,
  body?: unknown,
];

/** One test for each call: it sends that request and hands on the answer. */
export function itCalls<S>(service: Type<S>, calls: ApiCall<S>[]): void {
  it.each(calls)('%s', async (_name, run, method, url, body) => {
    TestBed.configureTestingModule({ providers: [provideTestApp()] });
    const http = TestBed.inject(HttpTestingController);
    const result = run(TestBed.inject(service));
    const req = http.expectOne(`api/manager/${url}`);
    expect(req.request.method).toBe(method);
    if (body !== undefined) expect(req.request.body).toEqual(body);
    req.flush({ ok: true });
    expect(await result).toEqual({ ok: true });
    http.verify();
  });
}
