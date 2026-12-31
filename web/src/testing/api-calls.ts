import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import openapi from '../../../api/openapi.json';
import { provideTestApp } from './providers';

/** A call of an API service, and the request the API must get from it. */
type ApiCall<S> = [
  name: string,
  run: (api: S) => Promise<unknown>,
  method: string,
  /** After api/. */
  url: string,
  body?: unknown,
];

/** One test for each call: it sends that request, which the API's own description has, and hands on the answer. */
export function itCalls<S>(service: Type<S>, calls: ApiCall<S>[]): void {
  it.each(calls)('%s', async (_name, run, method, url, body) => {
    TestBed.configureTestingModule({ providers: [provideTestApp()] });
    const http = TestBed.inject(HttpTestingController);
    const result = run(TestBed.inject(service));
    const req = http.expectOne(`api/${url}`);
    expect(req.request.method).toBe(method);
    expect(described(method, url), `${method} ${url} in api/openapi.json`).toBe(true);
    if (body !== undefined) expect(req.request.body).toEqual(body);
    req.flush({ ok: true });
    expect(await result).toEqual({ ok: true });
    http.verify();
  });
}

/** Whether the API has it, and knows each word after the "?". */
function described(method: string, url: string): boolean {
  const [path, query] = url.split('?');
  const paths = openapi.paths as Record<string, Record<string, Operation>>;
  const asked = [...new URLSearchParams(query).keys()];
  return Object.entries(paths).some(
    ([known, operations]) =>
      new RegExp(`^${known.replace(/\{\w+\}/g, '[^/]+')}$`).test(`/${path}`) &&
      asked.every((name) =>
        operations[method.toLowerCase()]?.parameters?.some((p) => p.name === name),
      ) &&
      method.toLowerCase() in operations,
  );
}

interface Operation {
  parameters?: { name: string }[];
}
