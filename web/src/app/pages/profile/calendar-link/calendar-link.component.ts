import { Component, ElementRef, afterNextRender, computed, inject, input } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { NotifyService } from '../../../core/notify.service';
import { SchoolEventsService } from '../../../core/school-events.service';
import { StudentApiService } from '../../../core/student-api.service';
import { TeacherApiService } from '../../../core/teacher-api.service';
import { confirm } from '../../../shared/confirm-dialog/confirm-dialog.component';
import { DialogService } from '../../../shared/dialog.service';
import { scrollToWhileLoading } from '../../../shared/scroll-to.utils';
import { UI } from '../../../shared/ui.imports';
import { loader } from '../../../shared/loader.utils';
import { SavedSwitchComponent } from '../../../shared/forms/saved-switch/saved-switch.component';
import { actionRunner } from '../../../shared/action-runner.utils';

/**
 * The private calendar link, to subscribe to from a phone or computer
 * calendar: a student's classes, or for a teacher the classes they teach.
 * It can be copied, opened as webcal:, or replaced, and may carry the school's
 * events too. A link to the profile
 * with #calendar lands on this card.
 */
@Component({
  selector: 'app-calendar-link',
  imports: [UI, SavedSwitchComponent],
  templateUrl: './calendar-link.component.html',
  styleUrl: './calendar-link.component.scss',
})
export class CalendarLinkComponent {
  /** Whose link: a student's (the default) or a teacher's. */
  readonly role = input<'student' | 'teacher'>('student');
  private readonly student = inject(StudentApiService);
  private readonly teacherApi = inject(TeacherApiService);
  private get api(): Pick<StudentApiService, 'calendarLink' | 'resetCalendarLink'> {
    return this.role() === 'teacher' ? this.teacherApi : this.student;
  }
  protected readonly events = inject(SchoolEventsService);
  private readonly notify = inject(NotifyService);
  private readonly dialogs = inject(DialogService);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly link = loader(
    () => this.role(),
    async () => (await this.api.calendarLink()).url,
  );
  /** Until they are loaded there is no telling whether the events are in it. */
  protected readonly eventsAsked = loader(async () => {
    if (!this.events.loaded()) await this.events.refresh();
  });
  protected readonly url = computed(() => this.link.value() ?? '');
  private readonly action = actionRunner();
  protected readonly busy = this.action.busy;

  constructor() {
    if (inject(ActivatedRoute).snapshot.fragment === 'calendar') {
      afterNextRender(() =>
        scrollToWhileLoading(this.host.nativeElement.querySelector('section')!),
      );
    }
  }

  /** The link has changed with the password. */
  reload(): Promise<void> {
    return this.link.reload();
  }

  /** The same link for calendar apps, which open webcal: links themselves. */
  protected webcal(): string {
    return this.url().replace(/^https?:/, 'webcal:');
  }

  /** Whether the school's events are in it. Saved at once. */
  protected readonly saveEvents = async (on: boolean) => {
    await this.events.setCalendar(on);
    this.notify.success('common.saved');
  };

  async copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.url());
      this.notify.success('calendarLink.copied');
    } catch {
      // Some browsers refuse; the link is on screen to copy by hand.
      this.notify.failed('calendarLink.copyFailed');
    }
  }

  async reset(): Promise<void> {
    const ok = await confirm(this.dialogs, {
      title: 'calendarLink.resetTitle',
      message: 'calendarLink.resetConfirm',
      confirm: 'calendarLink.reset',
      tone: 'danger',
    });
    if (!ok) return;
    await this.action.run(
      async () => this.link.value.set((await this.api.resetCalendarLink()).url),
      'calendarLink.resetDone',
    );
  }
}
