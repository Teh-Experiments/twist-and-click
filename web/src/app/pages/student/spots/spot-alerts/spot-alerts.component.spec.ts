import { TestBed } from '@angular/core/testing';
import { PushApiService } from '../../../../core/push-api.service';
import { StudentApiService } from '../../../../core/student-api.service';
import { classSummary } from '../../../../../testing/fixtures';
import { pushStatus } from '../../../../../testing/push.fixtures';
import {
  clickButton,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
  StandIns,
} from '../../../../../testing/providers';
import { SpotAlertsComponent } from './spot-alerts.component';

describe('SpotAlertsComponent', () => {
  async function render(
    spotAlerts: StandIns<StudentApiService>['spotAlerts'],
    status = pushStatus(),
  ) {
    const all = (enabled: boolean) => ({
      data: [
        { class: classSummary(), enabled },
        { class: classSummary({ id: 11 }), enabled },
      ],
    });
    const api = mockService(StudentApiService, {
      spotAlerts,
      setSpotAlert: {},
      setAllSpotAlerts: vi.fn(async (on: boolean) => all(on)),
    });
    const phones = mockService(PushApiService, { status: status });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [SpotAlertsComponent],
      providers: [provideTestApp(), api.provider, phones.provider, notify.provider],
    });
    const fixture = TestBed.createComponent(SpotAlertsComponent);
    fixture.detectChanges();
    await settle(fixture);
    return {
      fixture,
      el: fixture.nativeElement as HTMLElement,
      api: api.mock,
      notify: notify.mock,
    };
  }

  const choices = () =>
    vi.fn().mockResolvedValue({
      data: [
        { class: classSummary(), enabled: false },
        { class: classSummary({ id: 11, weekday: 4 }), enabled: true },
      ],
    });

  it('lists the classes with a switch each', async () => {
    const { el } = await render(choices());
    expect(textOf(el)).toContain('spots.alertsTitle');
    expect(el.querySelectorAll('hlm-switch').length).toBe(2);
  });

  it('shows nothing when there is no class to choose', async () => {
    const { el } = await render(vi.fn().mockResolvedValue({ data: [] }));
    expect(textOf(el).trim()).toBe('');
  });

  it('turns emails on and off, and undoes the switch when saving fails', async () => {
    const { fixture, el, api, notify } = await render(choices());
    const switches = () => [...el.querySelectorAll<HTMLElement>('[role=switch]')];
    const flip = async (i: number) => {
      switches()[i].click();
      await settle(fixture);
      return switches()[i].getAttribute('aria-checked');
    };
    expect(await flip(0)).toBe('true');
    expect(api.setSpotAlert).toHaveBeenCalledWith(10, true);
    expect(notify.sent).toHaveBeenCalledWith('spots.alertOn');
    expect(await flip(1)).toBe('false');
    expect(notify.success).toHaveBeenCalledWith('spots.alertOff');

    api.setSpotAlert.mockRejectedValue(new Error('x'));
    expect(await flip(0)).toBe('true');
    expect(notify.error).toHaveBeenCalled();
  });

  it('turns every class on and off in one go', async () => {
    const { fixture, el, api, notify } = await render(choices());
    const on = () =>
      [...el.querySelectorAll('[role=switch]')].map((s) => s.getAttribute('aria-checked'));
    clickButton(el, 'spots.alertsAll');
    await settle(fixture);
    expect(api.setAllSpotAlerts).toHaveBeenLastCalledWith(true);
    expect(on()).toEqual(['true', 'true']);
    expect(notify.sent).toHaveBeenCalledWith('spots.alertAllOn');
    clickButton(el, 'spots.alertsNone');
    await settle(fixture);
    expect(on()).toEqual(['false', 'false']);
    expect(notify.success).toHaveBeenCalledWith('spots.alertAllOff');
  });

  it('asks how they want to be told, unless the school only sends emails', async () => {
    const how = (el: HTMLElement) => el.querySelector<HTMLElement>('[data-testid=how]');
    const { el } = await render(choices());
    expect(textOf(how(el)!)).toContain('spots.alertsHow');
    expect(how(el)!.querySelector('app-push-here')).not.toBeNull();
    TestBed.resetTestingModule();
    const without = await render(choices(), pushStatus({ enabled: false, key: null }));
    expect(how(without.el)).toBeNull();
  });

  it('reports a failed load', async () => {
    const { el } = await render(vi.fn().mockRejectedValue(new Error('x')));
    expect(textOf(el)).toContain('common.loadFailed');
  });
});
