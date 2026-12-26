import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  choose,
  mockNotify,
  optionsOf,
  provideTestApp,
  settle,
  textOf,
} from '../../../../testing/providers';
import { noticeChoice, pushDevice, pushStatus } from '../../../../testing/push.fixtures';
import { NoticeGroup, NoticeWays } from '../../../core/models/push.model';
import { PushService } from '../../../core/push.service';
import { NoticeWaysComponent } from './notice-ways.component';

describe('NoticeWaysComponent', () => {
  function render(first = pushStatus()) {
    const status = signal(first);
    const save = vi.fn(async (group: NoticeGroup, ways: NoticeWays) =>
      status.update((s) => ({
        ...s,
        choices: s.choices.map((c) => (c.group === group ? { ...c, ...ways } : c)),
      })),
    );
    TestBed.configureTestingModule({
      imports: [NoticeWaysComponent],
      providers: [
        provideTestApp(),
        mockNotify().provider,
        { provide: PushService, useValue: { status, choose: save } },
      ],
    });
    const fixture = TestBed.createComponent(NoticeWaysComponent);
    fixture.componentRef.setInput('group', first.choices[0].group);
    fixture.componentRef.setInput('label', 'x.label');
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const shown = () => el.querySelector('button')!.textContent;
    const nowhere = () => el.querySelector('[data-testid=nowhere]');
    return { fixture, el, status, save, shown, nowhere };
  }

  it('saves the way chosen, and says when no device has them on', async () => {
    const { fixture, el, status, save, shown, nowhere } = render();
    expect(el.querySelector('label')!.htmlFor).toBe(el.querySelector('button')!.id);
    expect(optionsOf(el, 'app-select')).toEqual([
      'push.ways.push',
      'push.ways.email',
      'push.ways.both',
    ]);
    expect(shown()).toContain('push.ways.push');
    expect(nowhere()).not.toBeNull();

    choose(el, 'app-select', 'push.ways.both');
    await settle(fixture);
    expect(save).toHaveBeenLastCalledWith('spots', { push: true, email: true });
    expect(shown()).toContain('push.ways.both');

    choose(el, 'app-select', 'push.ways.email');
    await settle(fixture);
    expect(save).toHaveBeenLastCalledWith('spots', { push: false, email: true });
    expect(nowhere()).toBeNull();

    status.set(pushStatus({ devices: [pushDevice()] }));
    await settle(fixture);
    expect(nowhere()).toBeNull();
    // The same again saves nothing.
    choose(el, 'app-select', 'push.ways.push');
    await settle(fixture);
    expect(save).toHaveBeenCalledTimes(2);
  });

  it('can be off for some news, with a hint of what it is', async () => {
    const { fixture, el, save, shown, nowhere } = render(
      pushStatus({ choices: [noticeChoice('events', { can_be_off: true })] }),
    );
    fixture.componentRef.setInput('hint', 'x.hint');
    fixture.detectChanges();
    expect(textOf(el)).toContain('x.hint');
    expect(nowhere()).toBeNull();
    choose(el, 'app-select', 'push.ways.off');
    await settle(fixture);
    expect(save).toHaveBeenLastCalledWith('events', { push: false, email: false });
    expect(shown()).toContain('push.ways.off');
  });

  it('only offers the email where the school has notifications off', async () => {
    const off = { push: false, email: false, can_be_off: true };
    const { fixture, el, status, save, shown, nowhere } = render(
      pushStatus({ enabled: false, choices: [noticeChoice('events', off)] }),
    );
    expect(shown()).toContain('push.ways.off');
    expect(optionsOf(el, 'app-select')).toEqual(['push.ways.email', 'push.ways.off']);
    choose(el, 'app-select', 'push.ways.email');
    await settle(fixture);
    // By email for now, and by notification if the school turns them on.
    expect(save).toHaveBeenLastCalledWith('events', { push: true, email: false });
    expect(shown()).toContain('push.ways.email');
    expect(nowhere()).toBeNull();
    status.set(pushStatus({ choices: status().choices }));
    await settle(fixture);
    expect(shown()).toContain('push.ways.push');
  });
});
