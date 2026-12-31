import { Injectable, inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { LanguageService } from '../../../core/language.service';
import { NotifyService } from '../../../core/notify.service';
import { SchoolClockService } from '../../../core/school-clock.service';
import { SetupApiService } from '../../../core/setup-api.service';
import {
  CancellationEmails,
  SessionDetail,
  SessionVisitor,
  TeacherEmails,
  UsualTimes,
} from '../../../core/school.model';
import { DateTimes, SessionDatesApiService } from '../../../core/session-dates-api.service';
import { ConfirmData, confirm } from '../../../shared/confirm-dialog/confirm-dialog.component';
import { DialogService } from '../../../shared/dialog.service';
import { countKey, dateTitle } from '../../../shared/labels.utils';
import { sayTold } from '../../../shared/told.utils';
import { CoverDialogComponent } from './cover-dialog/cover-dialog.component';
import { TeachersDialogComponent } from './teachers-dialog/teachers-dialog.component';
import { FormDialogField, openForm } from '../../../shared/form-dialog/form-dialog.component';
import { hasEnded } from '../../../shared/sessions/session-status.utils';

interface Telling {
  note: string | null;
  notify: boolean;
}

const MINUTE = 60_000;

/**
 * What a manager changes on one date from its page: another time, room or
 * teacher, back to the usual ones, cancelled or back on. Each asks first and offers to email
 * the students expected that day and the teachers, with an optional note.
 * They answer whether anything was saved, so the page knows to load again.
 */
@Injectable({ providedIn: 'root' })
export class SessionChangesService {
  private readonly setupApi = inject(SetupApiService);
  private readonly dates = inject(SessionDatesApiService);
  private readonly dialogs = inject(DialogService);
  private readonly notify = inject(NotifyService);
  private readonly translate = inject(TranslateService);
  private readonly clock = inject(SchoolClockService);
  private readonly language = inject(LanguageService);

  /** Another time, length or room, only for this date. */
  async move(s: SessionDetail): Promise<boolean> {
    let rooms;
    try {
      rooms = await this.setupApi.rooms();
    } catch (err) {
      this.notify.error(err);
      return false;
    }
    const result = await openForm(this.dialogs, {
      title: 'session.moveTitle',
      intro: this.date(s),
      fields: [
        { key: 'starts_at', label: 'session.moveTime', type: 'time', required: true },
        { key: 'duration_minutes', label: 'session.moveLength', type: 'number', required: true },
        {
          key: 'room_id',
          label: 'session.moveRoom',
          type: 'select',
          required: true,
          options: rooms.map((r) => ({ value: r.id, label: r.name })),
          hint: 'session.moveHint',
        },
        ...this.telling('session.moveNoteHint', 'session.moveNotifyHint', s),
      ],
      value: {
        starts_at: s.start,
        duration_minutes: (Date.parse(s.ends_at) - Date.parse(s.starts_at)) / MINUTE,
        room_id: s.class.room.id,
        notify: true,
      },
      submitLabel: 'session.moveSave',
      save: (v: Omit<DateTimes, 'note' | 'notify'> & Telling) =>
        this.dates.changeTimes(s.id, {
          ...v,
          starts_at: v.starts_at.slice(0, 5),
          note: v.note || null,
        }),
    });
    return this.done(result, 'session.moved');
  }

  /** The time and room of every week again. */
  async moveBack(s: SessionDetail, usual: UsualTimes): Promise<boolean> {
    const result = await openForm(this.dialogs, {
      title: 'session.moveBackTitle',
      intro: this.date(s),
      fields: this.telling('session.moveNoteHint', 'session.moveNotifyHint', s),
      value: { notify: true },
      submitLabel: 'session.moveBack',
      save: (v: Telling) =>
        this.dates.changeTimes(s.id, {
          starts_at: usual.start,
          duration_minutes: usual.duration_minutes,
          room_id: usual.room.id,
          note: v.note || null,
          notify: v.notify,
        }),
    });
    return this.done(result, 'session.moved');
  }

  /** Someone else teaches it, only this date. */
  async teachers(s: SessionDetail): Promise<boolean> {
    return this.teachersChanged(
      await this.dialogs.open<{ emails: TeacherEmails | null }>(TeachersDialogComponent, s, 'lg'),
    );
  }

  /** Its usual teachers again. */
  async teachersBack(s: SessionDetail): Promise<boolean> {
    const result = await openForm(this.dialogs, {
      title: 'session.teachers.backTitle',
      intro: this.date(s),
      fields: [
        { key: 'note', label: 'session.teachers.note', type: 'text' },
        {
          key: 'notify',
          label: 'session.teachers.notify',
          type: 'checkbox',
          hint: 'session.teachers.notifyHint',
        },
      ],
      value: { notify: true },
      submitLabel: 'session.teachers.back',
      save: (v: Telling) =>
        this.dates.changeTeachers(s.id, {
          teacher_ids: [],
          teacher_name: null,
          note: v.note || null,
          notify: v.notify,
        }),
    });
    return this.teachersChanged(result);
  }

  private teachersChanged(result: { emails: TeacherEmails | null } | undefined): boolean {
    if (!result) return false;
    const { emails } = result;
    if (emails && !emails.mail_configured) this.notify.failed('session.movedMailOff');
    else if (!emails?.teachers) this.notify.success('common.saved');
    else
      this.notify.success(countKey('session.teachers.told', emails.teachers), {
        n: emails.teachers,
      });
    return true;
  }

  /** Someone fills the missing role, only this date. */
  async cover(s: SessionDetail): Promise<boolean> {
    const added = await this.dialogs.open<{ emails: CancellationEmails | null }>(
      CoverDialogComponent,
      s,
      'lg',
    );
    if (!added?.emails?.mail_configured) return this.done(added, 'spots.hand.added');
    // One person: nothing to count.
    this.notify.success('spots.hand.addedTold');
    return true;
  }

  /** The date is not held. One already over was not: there is nobody left to tell. */
  async cancel(s: SessionDetail): Promise<boolean> {
    if (hasEnded(s, this.clock.now())) return this.cancelPast(s);
    const result = await openForm(this.dialogs, {
      title: 'calendar.cancelConfirm',
      intro: this.date(s),
      fields: this.telling('calendar.cancelNoteHint', 'calendar.cancelConfirmHelp', s),
      value: { notify: true },
      submitLabel: 'calendar.cancelYes',
      cancelLabel: 'calendar.cancelNo',
      danger: true,
      save: (v: Telling) =>
        this.dates.update(s.id, {
          status: 'cancelled',
          note: v.note || null,
          notify: v.notify,
        }),
    });
    return this.done(result, 'calendar.cancelled');
  }

  private cancelPast(s: SessionDetail): Promise<boolean> {
    return this.cancelQuietly(s, {
      title: 'calendar.cancelPastConfirm',
      message: 'calendar.cancelPastHelp',
      confirm: 'calendar.cancelYes',
    });
  }

  /** Off already because of a holiday: it stays so without it, and its room is free. Its students know that it is off. */
  cancelForGood(s: SessionDetail): Promise<boolean> {
    return this.cancelQuietly(s, {
      title: 'calendar.cancelForGoodConfirm',
      message: 'calendar.cancelForGoodHelp',
      confirm: 'calendar.cancelForGoodYes',
    });
  }

  /** After asking, and telling nobody. */
  private async cancelQuietly(s: SessionDetail, question: ConfirmData): Promise<boolean> {
    const sure = await confirm(this.dialogs, {
      ...question,
      dismiss: 'calendar.cancelNo',
      tone: 'danger',
    });
    if (!sure) return false;
    try {
      return this.done(
        await this.dates.update(s.id, { status: 'cancelled', note: null, notify: false }),
        'calendar.cancelled',
      );
    } catch (err) {
      this.notify.error(err);
      return false;
    }
  }

  /** A cancelled date is held after all. */
  async restore(s: SessionDetail): Promise<boolean> {
    const result = await openForm(this.dialogs, {
      title: 'calendar.restoreConfirm',
      intro: this.date(s),
      fields: this.telling('calendar.restoreNoteHint', 'calendar.restoreConfirmHelp', s),
      value: { notify: true },
      submitLabel: 'calendar.restoreYes',
      save: (v: Telling) =>
        this.dates.update(s.id, {
          status: 'scheduled',
          note: v.note || null,
          notify: v.notify,
        }),
    });
    return this.done(result, 'calendar.restored');
  }

  /** What each dialog is about. */
  private date(s: SessionDetail): string {
    return dateTitle(s, this.language.current());
  }

  private telling(noteHint: string, notifyHint: string, s: SessionDetail): FormDialogField[] {
    const hint = s.visitors.length
      ? `${this.translate.instant(notifyHint)} ${this.untold(s.visitors)}`
      : notifyHint;
    return [
      { key: 'note', label: 'calendar.cancelNote', type: 'text', hint: noteHint },
      { key: 'notify', label: 'calendar.cancelNotify', type: 'checkbox', hint },
    ];
  }

  /** Visitors have no account, so the app can't reach them. */
  private untold(visitors: SessionVisitor[]): string {
    const names = visitors.map((v) => v.name).join(', ');
    return this.translate.instant(countKey('visitors.untold', visitors.length), { names });
  }

  /** Says who is told; the texts are `key` plus Told or MailOff. */
  private done(
    result: { emails: CancellationEmails | null; spots_freed?: number } | undefined,
    key: string,
  ): boolean {
    if (!result) return false;
    const { emails, spots_freed: freed } = result;
    sayTold(this.notify, this.translate, key, emails);
    // Its students can't be at two classes at once.
    if (freed) this.notify.success(countKey('calendar.spotsFreed', freed), { n: freed });
    return true;
  }
}
