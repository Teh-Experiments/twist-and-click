import { itCalls } from '../../testing/api-calls';
import { WaitlistApiService } from './waitlist-api.service';

describe('WaitlistApiService', () => {
  const place = { term_id: 7, role: 'leader', notify: true } as const;
  itCalls(WaitlistApiService, [
    ['list', (a) => a.list(10), 'GET', 'manager/classes/10/waitlist'],
    [
      'add',
      (a) => a.add(10, { user_id: 20, role: 'both' }),
      'POST',
      'manager/classes/10/waitlist',
      { user_id: 20, role: 'both' },
    ],
    ['givePlace', (a) => a.givePlace(3, place), 'POST', 'manager/waitlist/3/enrol', place],
    ['remove', (a) => a.remove(3), 'DELETE', 'manager/waitlist/3'],
  ]);
});
