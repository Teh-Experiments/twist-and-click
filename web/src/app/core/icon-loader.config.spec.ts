import { TestBed } from '@angular/core/testing';
import { injectNgIconLoader } from '@ng-icons/core';
import { provideAppIcons } from './icon-loader.config';

describe('provideAppIcons', () => {
  it('draws the icons from the app set, and nothing for unknown names', async () => {
    TestBed.configureTestingModule({ providers: [provideAppIcons()] });
    const loader = TestBed.runInInjectionContext(() => injectNgIconLoader())!;

    expect(await loader('iconoirCalendar')).toContain('<svg');
    expect(await loader('iconoirNoSuchIcon')).toBe('');
  });
});
