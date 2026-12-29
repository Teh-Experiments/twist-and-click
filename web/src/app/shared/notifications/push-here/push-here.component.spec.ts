import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  clickButton,
  mockDialogs,
  mockNotify,
  provideTestApp,
  settle,
  textOf,
} from '../../../../testing/providers';
import { PushHere } from '../../../core/models/push.model';
import { PushService } from '../../../core/push.service';
import { InstallGuideComponent } from '../../install-app/install-guide/install-guide.component';
import { PushHereComponent } from './push-here.component';

describe('PushHereComponent', () => {
  function render(state: PushHere, quiet = false) {
    const here = signal(state);
    const push = {
      here,
      turnOn: vi.fn(async () => {
        here.set('on');
        return 'granted';
      }),
      turnOff: vi.fn(async () => here.set('off')),
    };
    const notify = mockNotify();
    const dialogs = mockDialogs();
    TestBed.configureTestingModule({
      imports: [PushHereComponent],
      providers: [
        provideTestApp(),
        notify.provider,
        dialogs.provider,
        { provide: PushService, useValue: push },
      ],
    });
    const fixture = TestBed.createComponent(PushHereComponent);
    fixture.componentRef.setInput('quiet', quiet);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, push, notify: notify.mock, dialogs: dialogs.mock };
  }

  it('turns them on and off', async () => {
    const { fixture, el, notify } = render('off');
    clickButton(el, 'push.turnOn');
    await settle(fixture);
    expect(notify.success).toHaveBeenLastCalledWith('push.turnedOn');
    expect(textOf(el)).toContain('push.here.on');
    clickButton(el, 'push.turnOff');
    await settle(fixture);
    expect(notify.success).toHaveBeenLastCalledWith('push.turnedOff');
    expect(textOf(el)).toContain('push.here.off');
  });

  it('says so when the question got no answer, and why it is blocked after a no', async () => {
    const { fixture, el, push, notify } = render('off');
    push.turnOn.mockResolvedValue('default');
    clickButton(el, 'push.turnOn');
    await settle(fixture);
    expect(notify.info).toHaveBeenCalledWith('push.dismissed');

    push.turnOn.mockImplementation(async () => {
      push.here.set('blocked');
      return 'denied';
    });
    clickButton(el, 'push.turnOn');
    await settle(fixture);
    expect(notify.info).toHaveBeenCalledTimes(1);
    expect(textOf(el)).toContain('push.here.blocked');
    expect(el.querySelector('button')).toBeNull();
  });

  it('shows an iPhone how to have them', () => {
    const { el, dialogs } = render('install');
    clickButton(el, 'push.seeHow');
    expect(dialogs.open).toHaveBeenCalledWith(InstallGuideComponent, {
      steps: 'apple',
      push: true,
    });
  });

  it('is quiet once they are on, where the page is about something else', () => {
    expect(textOf(render('on', true).el).trim()).toBe('');
    TestBed.resetTestingModule();
    expect(textOf(render('none', true).el)).toContain('push.here.none');
  });
});
