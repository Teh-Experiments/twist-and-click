import { itCalls } from '../../testing/api-calls';
import { SettingsApiService } from './settings-api.service';

describe('SettingsApiService', () => {
  itCalls(SettingsApiService, [
    ['get', (a) => a.get(), 'GET', 'manager/settings'],
    [
      'save',
      (a) => a.save({ school_name: 'S' } as never),
      'PUT',
      'manager/settings',
      { school_name: 'S' },
    ],
  ]);
});
