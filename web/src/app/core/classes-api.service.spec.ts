import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { danceClass } from '../../testing/fixtures';
import { provideTestApp } from '../../testing/providers';
import { itCalls } from '../../testing/api-calls';
import { ClassesApiService } from './classes-api.service';

describe('ClassesApiService', () => {
  it('lists the classes, and adds one', async () => {
    TestBed.configureTestingModule({ providers: [provideTestApp()] });
    const http = TestBed.inject(HttpTestingController);
    const api = TestBed.inject(ClassesApiService);
    const list = api.list();
    http.expectOne('api/manager/classes').flush({ data: [danceClass()] });
    expect(await list).toEqual([danceClass()]);
    const added = api.create({ weekday: 1 } as never);
    const req = http.expectOne({ method: 'POST', url: 'api/manager/classes' });
    expect(req.request.body).toEqual({ weekday: 1 });
    req.flush({ data: danceClass() });
    expect(await added).toEqual(danceClass());
  });

  itCalls(ClassesApiService, [
    [
      'update',
      (a) => a.update(10, { weekday: 1 } as never),
      'PUT',
      'manager/classes/10',
      { weekday: 1 },
    ],
    ['remove', (a) => a.remove(10), 'DELETE', 'manager/classes/10'],
    ['remove, confirmed', (a) => a.remove(10, true), 'DELETE', 'manager/classes/10?confirm=1'],
    ['reach', (a) => a.reach(10, '2027-02-01'), 'GET', 'manager/classes/10/reach?from=2027-02-01'],
    [
      'cancelChange',
      (a) => a.cancelChange(10, { notify: true, confirm: false }),
      'DELETE',
      'manager/classes/10/schedule-change?notify=1',
    ],
  ]);
});
