import { TestBed } from '@angular/core/testing';
import { EngagementApiService } from '../../../../../core/engagement-api.service';
import { StudentPause } from '../../../../../core/models/engagement.model';
import { SchoolClockService } from '../../../../../core/school-clock.service';
import { FORM_REMOVE } from '../../../../../shared/form-dialog/form-dialog.component';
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
} from '../../../../../../testing/providers';
import { StudentPausesComponent } from './student-pauses.component';

describe('StudentPausesComponent', () => {
  const injury: StudentPause = {
    id: 1,
    starts_on: '2027-01-10',
    ends_on: null,
    reason: 'Injury',
  };
  const trip: StudentPause = {
    id: 2,
    starts_on: '2026-11-01',
    ends_on: '2026-11-15',
    reason: null,
  };

  async function render(dialogs: ReturnType<typeof mockDialogs> = mockDialogs()) {
    const api = mockService(EngagementApiService, {
      addPause: { data: { id: 3, starts_on: '2027-03-01', ends_on: '2027-03-10', reason: 'Trip' } },
      updatePause: { data: { ...injury, ends_on: '2027-02-10' } },
      removePause: UNUSED,
    });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [StudentPausesComponent],
      providers: [provideTestApp(), api.provider, notify.provider, dialogs.provider],
    });
    TestBed.inject(SchoolClockService).now.set(Date.parse('2027-01-25T12:00:00Z'));
    const fixture = TestBed.createComponent(StudentPausesComponent);
    fixture.componentRef.setInput('studentId', 7);
    fixture.componentRef.setInput('name', 'Eva');
    fixture.componentRef.setInput('pauses', [injury, trip]);
    const changed = vi.fn();
    fixture.componentInstance.changed.subscribe(changed);
    fixture.detectChanges();
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const rows = () => [...el.querySelectorAll<HTMLElement>('li')];
    return {
      fixture,
      el,
      rows,
      api: api.mock,
      notify: notify.mock,
      dialogs: dialogs.mock,
      changed,
    };
  }

  it('lists the pauses, the one in force marked', async () => {
    const { rows } = await render();
    expect(textOf(rows()[0])).toContain('pauses.openEnded');
    expect(textOf(rows()[0])).toContain('pauses.now');
    expect(textOf(rows()[0])).toContain('Injury');
    expect(textOf(rows()[1])).toContain('pauses.range');
    expect(rows()[1].className).toContain('opacity-60');
    // Each pencil says which pause it changes.
    const names = rows().map((r) => r.querySelector('button')!.getAttribute('aria-label')!);
    expect(names[0]).toMatch(/^pauses\.edit: ./);
    expect(names[1]).toMatch(/^pauses\.edit: ./);
  });

  it('adds a pause, empty fields sent as nothing', async () => {
    const { fixture, el, rows, api, notify, dialogs, changed } = await render(
      formDialogs({ starts_on: '2027-03-01', ends_on: '2027-03-10', reason: 'Trip' }),
    );
    clickButton(el, 'pauses.addShort');
    await settle(fixture);
    expect(dialogs.open.mock.calls[0][1].value).toEqual({ starts_on: '2027-01-25' });
    expect(api.addPause).toHaveBeenCalledWith(7, {
      starts_on: '2027-03-01',
      ends_on: '2027-03-10',
      reason: 'Trip',
    });
    expect(notify.success).toHaveBeenCalledWith('common.saved');
    expect(rows().length).toBe(3);
    // The page loads the student again, or another tab would bring the old ones back.
    expect(changed).toHaveBeenCalledOnce();
    expect(textOf(rows()[0])).toContain('Trip');
  });

  it('changes a pause and deletes one after asking', async () => {
    const { fixture, rows, api } = await render(
      formDialogs({ starts_on: '2027-01-10', ends_on: '', reason: '' }),
    );
    clickButton(rows()[0], '');
    await settle(fixture);
    expect(api.updatePause).toHaveBeenCalledWith(1, {
      starts_on: '2027-01-10',
      ends_on: null,
      reason: null,
    });
    expect(rows().length).toBe(2);

    TestBed.resetTestingModule();
    const del = await render(mockDialogs(FORM_REMOVE, false, FORM_REMOVE, true));
    del.rows()[1].querySelector('button')!.click();
    await settle(del.fixture);
    expect(del.api.removePause).not.toHaveBeenCalled();
    del.rows()[1].querySelector('button')!.click();
    await settle(del.fixture);
    expect(del.api.removePause).toHaveBeenCalledWith(2);
    expect(del.rows().length).toBe(1);
    expect(del.changed).toHaveBeenCalledOnce();

    TestBed.resetTestingModule();
    const failing = await render(mockDialogs(FORM_REMOVE, true));
    failing.api.removePause.mockRejectedValueOnce(new Error('x'));
    failing.rows()[0].querySelector('button')!.click();
    await settle(failing.fixture);
    expect(failing.notify.error).toHaveBeenCalled();
  });
});
