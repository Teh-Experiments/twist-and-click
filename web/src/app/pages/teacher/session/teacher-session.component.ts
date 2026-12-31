import { Component, computed, inject, input } from '@angular/core';
import { NotifyService } from '../../../core/notify.service';
import { SchoolClockService } from '../../../core/school-clock.service';
import { RosterStudent, SessionVisitor } from '../../../core/school.model';
import { TeacherApiService } from '../../../core/teacher-api.service';
import { DialogService } from '../../../shared/dialog.service';
import { SessionRecapComponent } from '../../../shared/recaps/session-recap/session-recap.component';
import { SchoolContactComponent } from '../../../shared/school-contact/school-contact.component';
import { UI } from '../../../shared/ui.imports';
import { UsualTimesComponent } from '../../../shared/usual-times/usual-times.component';
import { removeNotice } from '../../../shared/sessions/remove-notice.utils';
import { SessionHeadComponent } from '../../../shared/sessions/session-head/session-head.component';
import { SessionRosterComponent } from '../../../shared/sessions/session-roster/session-roster.component';
import { SessionVisitorsService } from '../../../shared/sessions/session-visitors.service';
import { hasStarted } from '../../../shared/sessions/session-status.utils';
import { CannotTeachComponent } from './cannot-teach/cannot-teach.component';
import { loader } from '../../../shared/loader.utils';
import { actionRunner } from '../../../shared/action-runner.utils';

/**
 * One class date as a teacher sees it: when and where, who teaches it, and
 * who is coming in a column per role, then who said they are not coming.
 * Before the class they can record that a student won't come, and say that
 * they can't teach it themselves. Once it has started, each student has
 * "Didn't come", for those who miss it without telling the school. They can
 * also add someone who comes to this class only. What they
 * recorded can be taken back here, a notice the student gave cannot.
 */
@Component({
  selector: 'app-teacher-session-page',
  imports: [
    UI,
    SessionHeadComponent,
    SessionRosterComponent,
    SessionRecapComponent,
    CannotTeachComponent,
    SchoolContactComponent,
    UsualTimesComponent,
  ],
  templateUrl: './teacher-session.component.html',
  styleUrl: './teacher-session.component.scss',
})
export class TeacherSessionComponent {
  private readonly api = inject(TeacherApiService);
  private readonly clock = inject(SchoolClockService);
  private readonly dialogs = inject(DialogService);
  private readonly notify = inject(NotifyService);
  private readonly visitors = inject(SessionVisitorsService);

  /** From the route. */
  readonly id = input.required<string>();

  /** The date in the address; the last one stays on screen while stepping to the next. */
  protected readonly loaded = loader(
    () => Number(this.id()),
    async (id) => (await this.api.session(id)).data,
    { keep: true, whenBack: true },
  );
  protected readonly detail = computed(() => this.loaded.value() ?? null);
  /** On the way to another date: what is on screen is still the last one, so nothing on it can be used. */
  protected readonly stepping = computed(() => {
    const s = this.detail();
    return !!s && s.id !== Number(this.id());
  });
  private readonly action = actionRunner(() => this.loaded.reload());
  protected readonly busy = this.action.busy;

  /** The date went ahead and has started: who didn't come can be marked. */
  protected readonly held = computed(() => {
    const s = this.detail();
    return !!s && hasStarted(s, this.clock.now());
  });

  /** Before the class, a notice the student gave them; once it has started, that they didn't come. */
  async markAbsent(st: RosterStudent): Promise<void> {
    const id = this.detail()!.id;
    await this.action.run(
      () =>
        this.held() ? this.api.markNoShow(id, st.user_id) : this.api.recordNotice(id, st.user_id),
      'common.saved',
    );
  }

  /** Someone comes to this date only, without an account. */
  async addVisitor(): Promise<void> {
    const s = this.detail()!;
    if (await this.visitors.add(s, (visitor) => this.api.addVisitor(s.id, visitor)))
      this.notify.success('visitors.added');
    // Without a yes too: the answer may have been lost, and they are on the list.
    await this.loaded.reload();
  }

  async removeVisitor(v: SessionVisitor): Promise<void> {
    if (await this.visitors.confirmRemoval(v))
      await this.action.run(() => this.api.removeVisitor(v.id), 'common.saved');
  }

  async undo(st: RosterStudent): Promise<void> {
    await this.action.run(
      () =>
        removeNotice(this.dialogs, (confirmed) => this.api.removeNoShow(st.absence!.id, confirmed)),
      'common.saved',
    );
  }
}
