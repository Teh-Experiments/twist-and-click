import { TestBed } from '@angular/core/testing';
import { SetupApiService } from '../../../core/setup-api.service';
import { SessionDatesApiService } from '../../../core/session-dates-api.service';
import { inHours, room, sessionDetail, visitor } from '../../../../testing/fixtures';
import {
  formDialogs,
  mockNotify,
  mockServices,
  provideTestApp,
} from '../../../../testing/providers';
import { CoverDialogComponent } from './cover-dialog/cover-dialog.component';
import { TeachersDialogComponent } from './teachers-dialog/teachers-dialog.component';
import { SessionChangesService } from './session-changes.service';

describe('SessionChangesService', () => {
  function setup(...values: unknown[]) {
    const api = mockServices([SetupApiService, SessionDatesApiService], {
      rooms: vi.fn().mockResolvedValue([room(), room({ id: 5, name: 'Small room' })]),
      update: vi.fn().mockResolvedValue({ data: {}, emails: null, spots_freed: 0 }),
      changeTimes: vi.fn().mockResolvedValue({ data: {}, emails: null }),
      changeTeachers: vi.fn().mockResolvedValue({ data: {}, emails: null }),
    });
    const notify = mockNotify();
    const dialogs = formDialogs(...values);
    TestBed.configureTestingModule({
      providers: [provideTestApp(), api.provider, notify.provider, dialogs.provider],
    });
    return {
      changes: TestBed.inject(SessionChangesService),
      api: api.mock,
      notify: notify.mock,
      dialogs: dialogs.mock,
    };
  }

  const start = '2026-12-24T18:00:00Z';
  const detail = sessionDetail({ starts_at: start, ends_at: '2026-12-24T19:15:00Z' });

  it('moves one date, starting from its own time and room', async () => {
    const { changes, api, notify, dialogs } = setup({
      starts_at: '20:15:00',
      duration_minutes: 60,
      room_id: 5,
      note: '',
      notify: true,
    });
    api.changeTimes.mockResolvedValueOnce({
      data: {},
      emails: { sent: 9, teachers: 2, mail_configured: true },
      spots_freed: 1,
    });
    expect(await changes.move(detail)).toBe(true);
    expect(notify.success).toHaveBeenCalledWith('calendar.spotsFreed.one', { n: 1 });
    const data = dialogs.open.mock.calls[0][1];
    expect(data.value).toEqual({
      starts_at: '19:00',
      duration_minutes: 75,
      room_id: 4,
      notify: true,
    });
    expect(data.fields[2].options.map((o: { label: string }) => o.label)).toContain('Small room');
    expect(api.changeTimes).toHaveBeenCalledWith(100, {
      starts_at: '20:15',
      duration_minutes: 60,
      room_id: 5,
      note: null,
      notify: true,
    });
    expect(notify.success).toHaveBeenCalledWith('session.movedTold', { who: 'told.both' });
  });

  it('does nothing when it is called off, or the rooms do not load', async () => {
    const { changes, api, notify } = setup(undefined);
    expect(await changes.move(detail)).toBe(false);
    api.rooms.mockRejectedValue(new Error('x'));
    expect(await changes.move(detail)).toBe(false);
    expect(api.changeTimes).not.toHaveBeenCalled();
    expect(notify.error).toHaveBeenCalledTimes(1);
  });

  it('goes back to the usual time and room', async () => {
    const { changes, api, notify } = setup({ note: 'All fixed', notify: true });
    api.changeTimes.mockResolvedValueOnce({
      data: {},
      emails: { sent: 0, teachers: 0, mail_configured: false },
    });
    const usual = {
      start: '19:00',
      end: '20:00',
      duration_minutes: 60,
      room: { id: 4, name: 'Big room' },
    };
    expect(await changes.moveBack(detail, usual)).toBe(true);
    expect(api.changeTimes).toHaveBeenCalledWith(100, {
      starts_at: '19:00',
      duration_minutes: 60,
      room_id: 4,
      note: 'All fixed',
      notify: true,
    });
    expect(notify.failed).toHaveBeenCalledWith('session.movedMailOff');
  });

  it('fills the missing role, and says when the email could not go', async () => {
    const added = setup();
    added.dialogs.open.mockResolvedValue({ emails: null });
    expect(await added.changes.cover(detail)).toBe(true);
    expect(added.dialogs.open).toHaveBeenCalledWith(CoverDialogComponent, detail, 'lg');
    expect(added.notify.success).toHaveBeenCalledTimes(1);
    TestBed.resetTestingModule();
    const emails = { sent: 0, teachers: 0, mail_configured: false };
    const mailOff = setup();
    mailOff.dialogs.open.mockResolvedValue({ emails });
    expect(await mailOff.changes.cover(detail)).toBe(true);
    expect(mailOff.notify.failed).toHaveBeenCalledWith('spots.hand.addedMailOff');
    TestBed.resetTestingModule();
    const told = setup();
    told.dialogs.open.mockResolvedValue({
      emails: { sent: 1, teachers: 0, mail_configured: true },
    });
    expect(await told.changes.cover(detail)).toBe(true);
    expect(told.notify.success).toHaveBeenCalledWith('spots.hand.addedTold');
    TestBed.resetTestingModule();
    const closed = setup();
    closed.dialogs.open.mockResolvedValue(undefined);
    expect(await closed.changes.cover(detail)).toBe(false);
  });

  it('cancels a date', async () => {
    const { changes, api, notify } = setup({ note: '', notify: false }, { note: '', notify: true });
    const soon = sessionDetail({ ends_at: inHours(3) });
    expect(await changes.cancel(soon)).toBe(true);
    expect(api.update).toHaveBeenCalledWith(100, {
      status: 'cancelled',
      note: null,
      notify: false,
    });
    expect(notify.success).toHaveBeenCalledWith('common.saved');

    api.update.mockResolvedValueOnce({ data: {}, emails: { sent: 9, mail_configured: true } });
    expect(await changes.cancel(soon)).toBe(true);
    const who = 'told.students.other';
    expect(notify.success).toHaveBeenLastCalledWith('calendar.cancelledTold', { who });
  });

  it('cancels a date already over without offering an email nobody needs', async () => {
    const past = sessionDetail({ starts_at: inHours(-3), ends_at: inHours(-2) });
    const { changes, api, notify, dialogs } = setup(false, true, true);
    expect(await changes.cancel(past)).toBe(false);
    expect(api.update).not.toHaveBeenCalled();
    expect(await changes.cancel(past)).toBe(true);
    const asked = dialogs.open.mock.lastCall![1];
    expect(asked).toMatchObject({ message: 'calendar.cancelPastHelp' });
    expect(asked).not.toHaveProperty('fields');
    expect(api.update).toHaveBeenCalledWith(100, {
      status: 'cancelled',
      note: null,
      notify: false,
    });
    api.update.mockRejectedValueOnce(new Error('x'));
    expect(await changes.cancel(past)).toBe(false);
    expect(notify.error).toHaveBeenCalledTimes(1);
  });

  it('cancels for good a date that a holiday had already called off, telling nobody', async () => {
    const { changes, api, dialogs } = setup(false, true);
    expect(await changes.cancelForGood(detail)).toBe(false);
    expect(api.update).not.toHaveBeenCalled();
    expect(await changes.cancelForGood(detail)).toBe(true);
    expect(dialogs.open.mock.lastCall![1]).toMatchObject({
      message: 'calendar.cancelForGoodHelp',
      confirm: 'calendar.cancelForGoodYes',
      dismiss: 'calendar.cancelNo',
    });
    expect(api.update).toHaveBeenCalledWith(100, {
      status: 'cancelled',
      note: null,
      notify: false,
    });
  });

  it('puts a cancelled date back on, and says who is told', async () => {
    const { changes, api, notify, dialogs } = setup({ note: 'She is well again', notify: true });
    api.update.mockResolvedValueOnce({
      data: {},
      emails: { sent: 9, teachers: 0, mail_configured: true },
    });
    expect(await changes.restore(detail)).toBe(true);
    expect(dialogs.open.mock.calls[0][1].value).toEqual({ notify: true });
    expect(api.update).toHaveBeenCalledWith(100, {
      status: 'scheduled',
      note: 'She is well again',
      notify: true,
    });
    expect(notify.success).toHaveBeenCalledWith('calendar.restoredTold', {
      who: 'told.students.other',
    });
    expect(notify.success).toHaveBeenCalledTimes(1);
  });

  it('says which visitors the news does not reach', async () => {
    const { changes, dialogs } = setup(undefined, undefined);
    const hint = (call: number) => dialogs.open.mock.calls[call][1].fields.at(-1).hint;
    await changes.cancel(sessionDetail({ visitors: [visitor()] }));
    expect(hint(0)).toBe('calendar.cancelConfirmHelp visitors.untold.one');
    await changes.cancel(sessionDetail());
    expect(hint(1)).toBe('calendar.cancelConfirmHelp');
  });

  it('changes who teaches it, and says how many teachers are told', async () => {
    const told = (teachers: number, mail_configured = true) => ({
      emails: { teachers, mail_configured },
    });
    const { changes, notify, dialogs } = setup();
    for (const answer of [told(2), told(0), told(0, false)])
      dialogs.open.mockResolvedValueOnce(answer);
    expect(await changes.teachers(detail)).toBe(true);
    expect(dialogs.open).toHaveBeenCalledWith(TeachersDialogComponent, detail, 'lg');
    expect(notify.success).toHaveBeenLastCalledWith('session.teachers.told.other', { n: 2 });
    expect(await changes.teachers(detail)).toBe(true);
    expect(notify.success).toHaveBeenLastCalledWith('common.saved');
    expect(await changes.teachers(detail)).toBe(true);
    expect(notify.failed).toHaveBeenCalledWith('session.movedMailOff');
    expect(await changes.teachers(detail)).toBe(false);
  });

  it('puts the usual teachers back', async () => {
    const { changes, api, notify } = setup({ note: '', notify: true });
    expect(await changes.teachersBack(detail)).toBe(true);
    expect(api.changeTeachers).toHaveBeenCalledWith(100, {
      teacher_ids: [],
      teacher_name: null,
      note: null,
      notify: true,
    });
    expect(notify.success).toHaveBeenCalledWith('common.saved');
  });

  it('says how many gave back a spot in another class at that hour', async () => {
    const { changes, api, notify } = setup({ note: '', notify: false });
    api.update.mockResolvedValueOnce({ data: {}, emails: null, spots_freed: 2 });
    expect(await changes.restore(detail)).toBe(true);
    expect(notify.success).toHaveBeenCalledWith('calendar.spotsFreed.other', { n: 2 });
  });
});
