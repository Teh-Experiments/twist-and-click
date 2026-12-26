import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { mockNotify, provideTestApp, renderHost, settle } from '../../../../testing/providers';
import { SavedSwitchComponent } from './saved-switch.component';

@Component({
  imports: [SavedSwitchComponent],
  template: '<app-saved-switch inputId="sw" [checked]="on()" [save]="save" />',
})
class SwitchHost {
  on = signal(false);
  save = vi.fn(async (on: boolean) => this.on.set(on));
}

describe('SavedSwitchComponent', () => {
  const setup = () => {
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [SwitchHost],
      providers: [provideTestApp(), notify.provider],
    });
    const page = renderHost(SwitchHost, true);
    const control = () => page.el.querySelector<HTMLElement>('[role=switch]')!;
    return { ...page, control, notify: notify.mock };
  };

  it('saves what was chosen', async () => {
    const { host, fixture, control, notify } = setup();
    control().click();
    await settle(fixture);
    expect(host.save).toHaveBeenCalledWith(true);
    expect(control().getAttribute('aria-checked')).toBe('true');
    expect(notify.error).not.toHaveBeenCalled();
  });

  it('waits while saving, and goes back when it could not be saved', async () => {
    const { host, fixture, control, notify } = setup();
    let fail = (_: Error) => {};
    host.save.mockReturnValue(new Promise<void>((_, reject) => (fail = reject)));
    control().click();
    await settle(fixture);
    expect(control().getAttribute('aria-checked')).toBe('true');
    expect(control().hasAttribute('disabled')).toBe(true);

    const error = new Error('no');
    fail(error);
    await settle(fixture);
    expect(control().getAttribute('aria-checked')).toBe('false');
    expect(control().hasAttribute('disabled')).toBe(false);
    expect(notify.error).toHaveBeenCalledWith(error);
  });
});
