import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { clickButton, provideTestApp, settle, textOf } from '../../../../testing/providers';
import { PushHere } from '../../../core/models/push.model';
import { PushService } from '../../../core/push.service';
import { PushLapsedComponent } from './push-lapsed.component';

describe('PushLapsedComponent', () => {
  async function render(start: PushHere = 'off') {
    const here = signal<PushHere>(start);
    const had = signal(true);
    const push = {
      here,
      lapsed: computed(() => had() && here() === 'off'),
      leaveOff: vi.fn(() => had.set(false)),
      turnOn: vi.fn(async () => {
        here.set('on');
        return 'granted';
      }),
    };
    TestBed.configureTestingModule({
      imports: [PushLapsedComponent],
      providers: [provideTestApp(), { provide: PushService, useValue: push }],
    });
    const fixture = TestBed.createComponent(PushLapsedComponent);
    await settle(fixture);
    return { fixture, el: fixture.nativeElement as HTMLElement, here, push };
  }

  it('says why they are off, and goes once they are on again', async () => {
    const { fixture, el, push } = await render();
    expect(textOf(el)).toContain('push.lapsed.why');
    clickButton(el, 'push.turnOn');
    await settle(fixture);
    expect(push.turnOn).toHaveBeenCalled();
    expect(textOf(el)).toBe('');
  });

  it('goes for whoever wants them off', async () => {
    const { fixture, el, push } = await render();
    clickButton(el, 'push.lapsed.leaveOff');
    await settle(fixture);
    expect(push.leaveOff).toHaveBeenCalled();
    expect(textOf(el)).toBe('');
  });

  it('stays to explain it when the browser blocks them meanwhile', async () => {
    const { fixture, el, here } = await render();
    expect(textOf(el)).not.toContain('push.here');
    here.set('blocked');
    await settle(fixture);
    expect(textOf(el)).toContain('push.here.blocked');
    expect(textOf(el)).not.toContain('push.lapsed.leaveOff');
  });

  it('is not there for whoever already had them blocked', async () => {
    const { el } = await render('blocked');
    expect(textOf(el)).toBe('');
  });
});
