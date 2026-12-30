import { itCalls } from '../../testing/api-calls';
import { StaffApiService } from './staff-api.service';

describe('StaffApiService', () => {
  itCalls(StaffApiService, [
    ['managers', (a) => a.managers(), 'GET', 'manager/managers'],
    [
      'createManager',
      (a) => a.createManager({ name: 'Jon', email: 'jon@example.com', current_password: 'mine' }),
      'POST',
      'manager/managers',
      { name: 'Jon', email: 'jon@example.com', current_password: 'mine' },
    ],
    [
      'updateManager',
      (a) => a.updateManager(2, { active: false }),
      'PUT',
      'manager/managers/2',
      { active: false },
    ],
    ['inviteManager', (a) => a.inviteManager(2), 'POST', 'manager/managers/2/invite', {}],
  ]);
});
