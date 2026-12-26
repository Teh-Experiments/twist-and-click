import { itCalls } from '../../testing/api-calls';
import { ClassesApiService } from './classes-api.service';

describe('ClassesApiService', () => {
  itCalls(ClassesApiService, [
    ['classes', (a) => a.classes(), 'GET', 'classes'],
    ['create', (a) => a.create({ weekday: 1 } as never), 'POST', 'classes', { weekday: 1 }],
    ['update', (a) => a.update(10, { weekday: 1 } as never), 'PUT', 'classes/10', { weekday: 1 }],
    ['remove', (a) => a.remove(10), 'DELETE', 'classes/10'],
    ['remove, confirmed', (a) => a.remove(10, true), 'DELETE', 'classes/10?confirm=1'],
    ['reach', (a) => a.reach(10, '2027-02-01'), 'GET', 'classes/10/reach?from=2027-02-01'],
    [
      'cancelChange',
      (a) => a.cancelChange(10, { notify: true, confirm: false }),
      'DELETE',
      'classes/10/schedule-change?notify=1&confirm=0',
    ],
  ]);
});
