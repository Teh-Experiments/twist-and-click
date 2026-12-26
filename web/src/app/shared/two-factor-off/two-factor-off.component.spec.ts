import { TestBed } from '@angular/core/testing';
import {
  clickButton,
  mockDialogs,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
  UNUSED,
} from '../../../testing/providers';
import { TwoFactorOffComponent } from './two-factor-off.component';
import { TwoFactorOffService } from './two-factor-off.service';

describe('TwoFactorOffComponent', () => {
  function render(dialogs = mockDialogs(true)) {
    const api = mockService(TwoFactorOffService, { turnOff: UNUSED });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [TwoFactorOffComponent],
      providers: [provideTestApp(), api.provider, notify.provider, dialogs.provider],
    });
    const fixture = TestBed.createComponent(TwoFactorOffComponent);
    fixture.componentRef.setInput('user', { id: 20, name: 'Eva' });
    const done = vi.fn();
    fixture.componentInstance.done.subscribe(done);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, api: api.mock, notify: notify.mock, done };
  }

  it('asks first, then turns it off', async () => {
    const { fixture, el, api, notify, done } = render(mockDialogs(false, true));
    clickButton(el, 'twoFactorOff.button');
    await settle(fixture);
    expect(api.turnOff).not.toHaveBeenCalled();

    clickButton(el, 'twoFactorOff.button');
    await settle(fixture);
    expect(api.turnOff).toHaveBeenCalledWith(20);
    expect(notify.success).toHaveBeenCalledWith('twoFactorOff.done');
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('says when it could not, and can be tried again', async () => {
    const { fixture, el, api, notify, done } = render();
    api.turnOff.mockRejectedValue(new Error('x'));
    clickButton(el, 'twoFactorOff.button');
    await settle(fixture);
    expect(notify.error).toHaveBeenCalled();
    expect(done).not.toHaveBeenCalled();
    expect(el.querySelector('button')!.disabled).toBe(false);
  });

  it('explains the button when asked to', () => {
    const { fixture, el } = render();
    expect(textOf(el)).not.toContain('twoFactorOff.help');
    fixture.componentRef.setInput('help', true);
    fixture.detectChanges();
    expect(textOf(el)).toContain('twoFactorOff.help');
  });
});
