import { TestBed } from '@angular/core/testing';
import { EngagementApiService } from '../../../../core/engagement-api.service';
import { Challenge } from '../../../../core/models/engagement.model';
import { ClassesApiService } from '../../../../core/classes-api.service';
import { SchoolClockService } from '../../../../core/school-clock.service';
import { FORM_REMOVE } from '../../../../shared/form-dialog/form-dialog.component';
import { danceClass } from '../../../../../testing/fixtures';
import {
  clickButton,
  formDialogs,
  mockDialogs,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
  UNUSED,
  StandIns,
} from '../../../../../testing/providers';
import { ChallengesTabComponent } from './challenges-tab.component';

describe('ChallengesTabComponent', () => {
  const january: Challenge = {
    id: 1,
    title: 'January together',
    target: 100,
    starts_on: '2027-01-01',
    ends_on: '2027-01-31',
    class: null,
    total: 120,
    people: 30,
    mine: null,
    state: 'running',
  };
  const balboa: Challenge = {
    ...january,
    id: 2,
    title: 'Balboa week',
    target: 20,
    total: 5,
    class: { id: 10, name: 'Balboa Beginners' },
    state: 'ended',
  };

  async function render(
    dialogs: ReturnType<typeof mockDialogs> = mockDialogs(),
    list?: StandIns<EngagementApiService>['challenges'],
  ) {
    const api = mockService(EngagementApiService, {
      challenges: list ?? { data: [january, balboa] },
      createChallenge: { data: january },
      updateChallenge: { data: january },
      removeChallenge: UNUSED,
    });
    const school = mockService(ClassesApiService, {
      classes: [danceClass(), danceClass({ id: 11, active: false })],
    });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [ChallengesTabComponent],
      providers: [
        provideTestApp(),
        api.provider,
        school.provider,
        notify.provider,
        dialogs.provider,
      ],
    });
    TestBed.inject(SchoolClockService).now.set(Date.parse('2027-01-25T12:00:00Z'));
    const fixture = TestBed.createComponent(ChallengesTabComponent);
    fixture.detectChanges();
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const rows = () => [...el.querySelectorAll<HTMLElement>('[data-testid=challenge]')];
    return {
      fixture,
      el,
      rows,
      api: api.mock,
      school: school.mock,
      notify: notify.mock,
      dialogs: dialogs.mock,
    };
  }

  it('lists the challenges with how far they got', async () => {
    const { rows } = await render();
    expect(textOf(rows()[0])).toContain('January together');
    expect(textOf(rows()[0])).toContain('challenges.state.running');
    expect(textOf(rows()[0])).toContain('challenges.wholeSchool');
    expect(textOf(rows()[0])).toContain('challenges.people');
    expect(textOf(rows()[1])).toContain('Balboa Beginners');
    expect(rows()[1].className).toContain('opacity-70');
  });

  it('makes a challenge for the school or one class, and changes one', async () => {
    const value = {
      title: 'Spring',
      target: '500',
      starts_on: '2027-03-01',
      ends_on: '2027-03-31',
      dance_class_id: null,
    };
    const { fixture, el, rows, api, dialogs, notify } = await render(
      formDialogs(value, { ...value, dance_class_id: '10' }),
    );
    clickButton(el, 'challenges.add');
    await settle(fixture);
    expect(api.createChallenge).toHaveBeenCalledWith({ ...value, target: 500 });
    const fields = dialogs.open.mock.calls[0][1].fields;
    expect(fields[4].options.length).toBe(2);
    expect(fields[4].options[0]).toEqual({ value: null, label: 'challenges.wholeSchool' });
    expect(notify.success).toHaveBeenCalledWith('common.saved');

    rows()[0].querySelector('button')!.click();
    await settle(fixture);
    expect(dialogs.open.mock.calls[1][1].value.dance_class_id).toBeNull();
    expect(api.updateChallenge).toHaveBeenCalledWith(1, {
      ...value,
      target: 500,
      dance_class_id: 10,
    });
  });

  it('deletes a challenge after asking, and reports failures', async () => {
    const { fixture, rows, api, notify, school } = await render(
      mockDialogs(FORM_REMOVE, false, FORM_REMOVE, true, FORM_REMOVE, true),
    );
    rows()[1].querySelector('button')!.click();
    await settle(fixture);
    expect(api.removeChallenge).not.toHaveBeenCalled();
    rows()[1].querySelector('button')!.click();
    await settle(fixture);
    expect(api.removeChallenge).toHaveBeenCalledWith(2);
    expect(notify.success).toHaveBeenCalledWith('common.deleted');

    api.removeChallenge.mockRejectedValueOnce(new Error('x'));
    rows()[1].querySelector('button')!.click();
    await settle(fixture);
    expect(notify.error).toHaveBeenCalledTimes(1);

    school.classes.mockRejectedValue(new Error('down'));
    rows()[0].querySelector('button')!.click();
    await settle(fixture);
    clickButton(fixture.nativeElement as HTMLElement, 'challenges.add');
    await settle(fixture);
    expect(notify.error).toHaveBeenCalledTimes(3);
  });

  it('says when there are none, and when they could not be loaded', async () => {
    const empty = await render(mockDialogs(), vi.fn().mockResolvedValue({ data: [] }));
    expect(textOf(empty.el)).toContain('challenges.empty');
    TestBed.resetTestingModule();
    const failed = await render(mockDialogs(), vi.fn().mockRejectedValue(new Error('down')));
    expect(textOf(failed.el)).toContain('common.loadFailed');
  });

  it('says which challenge each pencil changes', async () => {
    const { rows } = await render();
    expect(rows().map((r) => r.querySelector('button')!.getAttribute('aria-label'))).toEqual([
      'challenges.edit: January together',
      'challenges.edit: Balboa week',
    ]);
  });

  it('opens one form for a double click', async () => {
    const { fixture, el, dialogs } = await render();
    clickButton(el, 'challenges.add');
    clickButton(el, 'challenges.add');
    await settle(fixture);
    expect(dialogs.open).toHaveBeenCalledTimes(1);
  });
});
