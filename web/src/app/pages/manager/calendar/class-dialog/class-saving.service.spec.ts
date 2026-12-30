import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ClassesApiService } from '../../../../core/classes-api.service';
import { danceClass } from '../../../../../testing/fixtures';
import {
  formDialogs,
  mockNotify,
  mockService,
  provideTestApp,
  UNUSED,
} from '../../../../../testing/providers';
import { ClassSavingService } from './class-saving.service';

describe('ClassSavingService', () => {
  const conflict = new HttpErrorResponse({
    status: 409,
    error: { message: 'Removes 3 dates', confirm_required: true, impact: { absences: 3 } },
  });
  const value = { weekday: 3 } as never;

  /** With the answers to its questions, in order. */
  function setup(...answers: unknown[]) {
    const api = mockService(ClassesApiService, {
      create: UNUSED,
      update: { data: UNUSED, emails: null, spots_freed: 0, today_at: null },
      remove: {},
      cancelChange: {
        data: UNUSED,
        emails: { sent: 3, teachers: 1, mail_configured: true },
        spots_freed: 0,
        today_at: null,
      },
    });
    const notify = mockNotify();
    const dialogs = formDialogs(...answers);
    TestBed.configureTestingModule({
      providers: [provideTestApp(), api.provider, notify.provider, dialogs.provider],
    });
    const service = TestBed.inject(ClassSavingService);
    return { service, api: api.mock, notify: notify.mock, dialogs: dialogs.mock };
  }

  it('creates and updates a class', async () => {
    const { service, api, notify } = setup();
    expect(await service.create(value)).toBe(true);
    expect(await service.update(10, value)).toBe(true);
    expect(api.update).toHaveBeenCalledWith(10, value);
    expect(notify.success).toHaveBeenCalledTimes(2);
  });

  it('says how many emails go out, or that none could', async () => {
    const { service, api, notify } = setup();
    api.update.mockResolvedValueOnce({
      data: danceClass(),
      emails: { sent: 12, mail_configured: true },
    });
    await service.update(10, value);
    expect(notify.success).toHaveBeenCalledWith('timetable.savedTold', {
      who: 'told.students.other',
    });
    api.update.mockResolvedValueOnce({
      data: danceClass(),
      emails: { sent: 0, teachers: 0, mail_configured: false },
    });
    await service.update(10, value);
    expect(notify.error).toHaveBeenCalledWith(null, 'timetable.savedMailOff');
  });

  it('says when today keeps its hour, and how many spots in other classes are free again', async () => {
    const { service, api, notify } = setup();
    const answer = { data: danceClass(), emails: null, spots_freed: 1, today_at: '19:00' };
    api.update.mockResolvedValueOnce(answer);
    await service.update(10, value);
    expect(notify.success).toHaveBeenCalledWith('timetable.todayStays', { at: '19:00' });
    expect(notify.success).toHaveBeenCalledWith('calendar.spotsFreed.one', { n: 1 });
  });

  it('asks before dates with notices go, and passes other errors on', async () => {
    const { service, api } = setup(false, true);
    api.update.mockRejectedValueOnce(conflict).mockRejectedValueOnce(conflict);
    expect(await service.update(10, value)).toBe(false);
    expect(await service.update(10, value)).toBe(true);
    expect(api.update).toHaveBeenLastCalledWith(10, { weekday: 3, confirm: true });
    api.update.mockRejectedValueOnce(new Error('x'));
    await expect(service.update(10, value)).rejects.toThrow('x');
  });

  it('asks before dates changed on their own go too', async () => {
    const { service, api, dialogs } = setup(false);
    api.update.mockRejectedValueOnce(
      new HttpErrorResponse({
        status: 409,
        error: {
          message: '1 date',
          confirm_required: true,
          impact: { absences: 0, spots: 0, changed: 1 },
        },
      }),
    );
    expect(await service.update(10, value)).toBe(false);
    expect(dialogs.open.mock.calls[0][1]).toMatchObject({ title: 'timetable.removesTitle' });
  });

  it('asks before the students of a class that is deactivated leave it', async () => {
    const { service, api, dialogs } = setup(false);
    api.update.mockRejectedValueOnce(
      new HttpErrorResponse({
        status: 409,
        error: {
          message: '12 students',
          confirm_required: true,
          impact: { absences: 0, spots: 0, changed: 0, students: 12 },
        },
      }),
    );
    expect(await service.update(10, value)).toBe(false);
    expect(dialogs.open.mock.calls[0][1]).toMatchObject({ title: 'timetable.removesTitle' });
  });

  it('says who would have two classes at once, before saving a new class or a change', async () => {
    const { service, api, notify, dialogs } = setup(false, true, true);
    const busy = new HttpErrorResponse({
      status: 409,
      error: { message: 'Balboa: Ana', confirm_required: true, impact: { absences: 0, busy: 1 } },
    });
    api.create.mockRejectedValueOnce(busy).mockRejectedValueOnce(busy);
    expect(await service.create(value)).toBe(false);
    expect(notify.success).not.toHaveBeenCalled();
    expect(await service.create(value)).toBe(true);
    expect(api.create).toHaveBeenLastCalledWith({ weekday: 3, confirm: true });
    api.update.mockRejectedValueOnce(busy);
    expect(await service.update(10, value)).toBe(true);
    const asked = { title: 'timetable.busyTitle', message: 'Balboa: Ana', tone: 'default' };
    expect(dialogs.open.mock.calls.map((c) => c[1])).toEqual(
      Array(3).fill(expect.objectContaining(asked)),
    );
  });

  it('takes a change back, with or without telling the class', async () => {
    const { service, api, notify } = setup({ notify: true }, { notify: false });
    expect(await service.cancelChange(danceClass())).toBe(true);
    expect(api.cancelChange).toHaveBeenCalledWith(10, { notify: true, confirm: false });
    expect(notify.success).toHaveBeenCalledWith('timetable.savedTold', { who: 'told.both' });
    await service.cancelChange(danceClass());
    expect(api.cancelChange).toHaveBeenLastCalledWith(10, { notify: false, confirm: false });
    expect(await service.cancelChange(danceClass())).toBe(false);
  });

  it('deletes after asking', async () => {
    const { service, api, notify } = setup(false, true);
    expect(await service.remove(10)).toBe(false);
    expect(api.remove).not.toHaveBeenCalled();
    expect(await service.remove(10)).toBe(true);
    expect(api.remove).toHaveBeenCalledWith(10, false);
    expect(notify.success).toHaveBeenCalledWith('common.deleted');
  });

  it('says what goes with a class that has students before deleting it', async () => {
    const { service, api, notify } = setup(true, false, true, true);
    api.remove.mockRejectedValueOnce(conflict).mockRejectedValueOnce(conflict);
    expect(await service.remove(10)).toBe(false);
    expect(notify.success).not.toHaveBeenCalled();
    expect(await service.remove(10)).toBe(true);
    expect(api.remove).toHaveBeenLastCalledWith(10, true);
  });
});
