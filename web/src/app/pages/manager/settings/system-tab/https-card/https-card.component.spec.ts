import { TestBed } from '@angular/core/testing';
import { SystemApiService } from '../../../../../core/system-api.service';
import { SystemInfo } from '../../../../../core/school.model';
import {
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
  StandIns,
} from '../../../../../../testing/providers';
import { HttpsCardComponent } from './https-card.component';

describe('HttpsCardComponent', () => {
  async function render(
    https: SystemInfo['https'],
    setHttps: StandIns<SystemApiService>['setHttps'] = { enabled: true, in_file: true },
  ) {
    const api = mockService(SystemApiService, { setHttps });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [HttpsCardComponent],
      providers: [provideTestApp(), api.provider, notify.provider],
    });
    const fixture = TestBed.createComponent(HttpsCardComponent);
    fixture.componentRef.setInput('https', https);
    const changed = vi.fn();
    fixture.componentInstance.changed.subscribe(changed);
    fixture.detectChanges();
    await settle(fixture);
    const toggle = fixture.nativeElement.querySelector(
      'button[role="switch"]',
    ) as HTMLButtonElement;
    return {
      fixture,
      el: fixture.nativeElement as HTMLElement,
      api: api.mock,
      notify: notify.mock,
      changed,
      toggle,
    };
  }

  it('turns it on from an https page', async () => {
    const { fixture, api, changed, notify, toggle } = await render({
      enabled: false,
      available: true,
      secure: true,
    });
    expect(toggle.disabled).toBe(false);
    toggle.click();
    await settle(fixture);
    expect(api.setHttps).toHaveBeenCalledWith(true);
    expect(changed).toHaveBeenCalledWith(true);
    expect(notify.success).toHaveBeenCalledWith('common.saved');
  });

  it('asks to open the app with https first', async () => {
    const { el, toggle } = await render({ enabled: false, available: true, secure: false });
    expect(toggle.disabled).toBe(true);
    expect(textOf(el)).toContain('settings.https.openWithHttps');
  });

  it('explains when the app cannot change its .htaccess', async () => {
    const { el, toggle } = await render({ enabled: false, available: false, secure: true });
    expect(toggle.disabled).toBe(true);
    expect(textOf(el)).toContain('settings.https.unavailable');
  });

  it('shows the switch as it was when saving fails', async () => {
    const { fixture, changed, notify, toggle } = await render(
      { enabled: true, available: true, secure: true },
      vi.fn().mockRejectedValue(new Error('x')),
    );
    toggle.click();
    await settle(fixture);
    expect(notify.error).toHaveBeenCalled();
    expect(changed).not.toHaveBeenCalled();
    expect(toggle.getAttribute('aria-checked')).toBe('true');
  });
});
