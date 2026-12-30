import { TestBed } from '@angular/core/testing';
import { StudentApiService } from '../../../core/student-api.service';
import { StudentSpotsService } from '../../../core/student-spots.service';
import { availableSpot, inHours, session } from '../../../../testing/fixtures';
import {
  clickButton,
  mockDialogs,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
  StandIns,
} from '../../../../testing/providers';
import { StudentSpotsComponent } from './student-spots.component';

describe('StudentSpotsComponent', () => {
  const mine = [
    { id: 9, role: 'leader' as const, claimed_at: inHours(-3), session: session({ id: 300 }) },
  ];

  async function render(spots: StandIns<StudentApiService>['spots'], answers: unknown[] = []) {
    const api = mockService(StudentApiService, {
      spots,
      takeSpot: {},
      releaseMySpot: {},
      spotAlerts: { data: [] },
    });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [StudentSpotsComponent],
      providers: [
        provideTestApp(),
        api.provider,
        notify.provider,
        mockDialogs(...answers).provider,
      ],
    });
    const fixture = TestBed.createComponent(StudentSpotsComponent);
    fixture.detectChanges();
    await settle(fixture);
    return {
      fixture,
      el: fixture.nativeElement as HTMLElement,
      api: api.mock,
      notify: notify.mock,
    };
  }

  const open = () =>
    vi.fn().mockResolvedValue({
      enabled: true,
      available: [availableSpot(), availableSpot({ id: 102, open: { role: 'leader', count: 1 } })],
      mine,
      timezone: 'UTC',
      pause: null,
    });

  it('says which date the school added the student to', async () => {
    const given = { enabled: true, available: [], timezone: 'UTC', pause: null };
    const { el } = await render(
      vi
        .fn()
        .mockResolvedValue({ ...given, mine: [...mine, { ...mine[0], id: 10, by_school: true }] }),
    );
    expect(textOf(el).split('spots.hand.mine')).toHaveLength(2);
  });

  it('lists the open spots and the ones the student took, and updates the badge', async () => {
    const { el } = await render(open());
    expect(textOf(el)).toContain('spots.open.other');
    expect(textOf(el)).toContain('spots.open.one');
    expect(textOf(el)).toContain('spots.release');
    expect(TestBed.inject(StudentSpotsService).available().length).toBe(2);
  });

  it('says that a pause is why nothing is offered, and until when', async () => {
    const answer = { enabled: true, available: [], mine: [], timezone: 'UTC' };
    const paused = async (ends_on: string | null) => {
      const spots = { ...answer, pause: { starts_on: '2026-12-01', ends_on } };
      const { el } = await render(vi.fn().mockResolvedValue(spots));
      TestBed.resetTestingModule();
      expect(textOf(el)).not.toContain('spots.noneHelp');
      return textOf(el.querySelector('[data-testid="spots-paused"]')!);
    };
    expect(await paused('2027-02-15')).toContain('spots.paused.until');
    expect(await paused(null)).toContain('spots.paused.open');
    const { el } = await render(vi.fn().mockResolvedValue({ ...answer, pause: null }));
    expect(textOf(el)).toContain('spots.noneHelp');
  });

  it('says when the spot of a notification has gone meanwhile', async () => {
    const { fixture, el } = await render(open());
    const said = async (session?: string) => {
      fixture.componentRef.setInput('session', session);
      await settle(fixture);
      return !!el.querySelector('[data-testid=spot-gone]');
    };
    expect(await said()).toBe(false);
    // Still free, taken by them, and gone.
    expect(await said('101')).toBe(false);
    expect(await said('300')).toBe(false);
    expect(await said('999')).toBe(true);
  });

  it('puts the news of open spots and the explanation beside the spots', async () => {
    const { el } = await render(open());
    const main = el.querySelector<HTMLElement>('.page-split > .page-main')!;
    const side = el.querySelector<HTMLElement>('.page-split > .page-side')!;
    expect(main.querySelectorAll('app-ticket').length).toBe(2);
    expect(textOf(main)).toContain('spots.mine');
    expect(side.querySelector('app-spot-alerts')).not.toBe(null);
    expect(textOf(side)).toContain('spots.howItWorks');
  });

  it('takes a spot after asking', async () => {
    const { fixture, el, api, notify } = await render(open(), [false, true]);
    clickButton(el, 'spots.take');
    await settle(fixture);
    expect(api.takeSpot).not.toHaveBeenCalled();
    clickButton(el, 'spots.take');
    await settle(fixture);
    expect(api.takeSpot).toHaveBeenCalledWith(101);
    expect(notify.success).toHaveBeenCalledWith('spots.taken');
  });

  it('gives a spot back after asking', async () => {
    const { fixture, el, api } = await render(open(), [false, true]);
    clickButton(el, 'spots.release');
    await settle(fixture);
    expect(api.releaseMySpot).not.toHaveBeenCalled();
    clickButton(el, 'spots.release');
    await settle(fixture);
    expect(api.releaseMySpot).toHaveBeenCalledWith(300);
  });

  it('reports a failed action', async () => {
    const { fixture, el, api, notify } = await render(open(), [true]);
    api.takeSpot.mockRejectedValue(new Error('gone'));
    clickButton(el, 'spots.take');
    await settle(fixture);
    expect(notify.error).toHaveBeenCalled();
  });

  it('says when the school does not offer open spots', async () => {
    const { el } = await render(
      vi.fn().mockResolvedValue({
        enabled: false,
        available: [availableSpot()],
        mine: [],
        timezone: 'UTC',
      }),
    );
    expect(textOf(el)).toContain('spots.disabled');
    expect(TestBed.inject(StudentSpotsService).available()).toEqual([]);
  });

  it('reports a failed load', async () => {
    const { el } = await render(vi.fn().mockRejectedValue(new Error('x')));
    expect(textOf(el)).toContain('common.loadFailed');
  });

  it('cannot give back a spot of a class that is going on', async () => {
    const now = { ...mine[0]!, session: session({ id: 301, starts_at: inHours(-0.5) }) };
    const { el } = await render(
      vi.fn().mockResolvedValue({
        enabled: true,
        available: [],
        mine: [now],
        timezone: 'UTC',
        pause: null,
      }),
    );
    expect(textOf(el)).toContain('student.inProgress');
    expect(textOf(el)).not.toContain('spots.release');
  });

  it('looks again when a notification brings them to another date', async () => {
    const none = { enabled: true, available: [], mine: [], timezone: 'UTC', pause: null };
    const spots = vi.fn().mockResolvedValue(none);
    const { fixture, el } = await render(spots);
    spots.mockResolvedValue({ ...none, available: [availableSpot({ id: 555 })] });
    fixture.componentRef.setInput('session', '555');
    fixture.detectChanges();
    // Not before the answer: the list on screen is from before the spot opened.
    expect(el.querySelector('[data-testid=spot-gone]')).toBeNull();
    await settle(fixture);
    expect(el.querySelector('[data-testid=spot-gone]')).toBeNull();
    expect(el.querySelectorAll('app-ticket').length).toBe(1);
  });
});
