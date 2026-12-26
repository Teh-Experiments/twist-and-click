import { itCalls } from '../../testing/api-calls';
import { SettingsApiService } from './settings-api.service';

describe('SettingsApiService', () => {
  itCalls(SettingsApiService, [
    ['settings', (a) => a.settings(), 'GET', 'settings'],
    [
      'saveSettings',
      (a) => a.saveSettings({ school_name: 'S' } as never),
      'PUT',
      'settings',
      { school_name: 'S' },
    ],
  ]);
});
