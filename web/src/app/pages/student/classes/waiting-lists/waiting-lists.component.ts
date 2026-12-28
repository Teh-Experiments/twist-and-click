import { Component, inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { LanguageService } from '../../../../core/language.service';
import { NotifyService } from '../../../../core/notify.service';
import { SchoolClockService } from '../../../../core/school-clock.service';
import { ClassSummary, FullClass, MyWaitlistEntry } from '../../../../core/school.model';
import { StudentApiService } from '../../../../core/student-api.service';
import { actionRunner } from '../../../../shared/action-runner.utils';
import { confirm } from '../../../../shared/confirm-dialog/confirm-dialog.component';
import { formatInstant } from '../../../../shared/dates.utils';
import { DialogService } from '../../../../shared/dialog.service';
import { disciplineTint } from '../../../../shared/discipline-colour.utils';
import { classTitle, weeklyTime } from '../../../../shared/labels.utils';
import { loader } from '../../../../shared/loader.utils';
import { UI } from '../../../../shared/ui.imports';
import { JoinWaitlistDialogComponent } from './join-waitlist-dialog/join-waitlist-dialog.component';

/**
 * The waiting lists the student is on, and a button to wait for another full
 * class. Not there at all while no class is full and they wait for none.
 */
@Component({
  selector: 'app-waiting-lists',
  imports: [UI],
  templateUrl: './waiting-lists.component.html',
  styleUrl: './waiting-lists.component.scss',
})
export class WaitingListsComponent {
  private readonly api = inject(StudentApiService);
  private readonly dialogs = inject(DialogService);
  private readonly notify = inject(NotifyService);
  private readonly translate = inject(TranslateService);
  private readonly language = inject(LanguageService);
  private readonly clock = inject(SchoolClockService);
  protected readonly action = actionRunner(() => this.list.reload());

  protected readonly list = loader(
    () => true,
    () => this.api.waitlists(),
  );
  protected readonly title = classTitle;
  protected readonly tint = disciplineTint;

  protected when(c: ClassSummary): string {
    return weeklyTime(c, this.language.current());
  }

  protected day(since: string): string {
    return formatInstant(since, this.language.current(), this.clock.timezone(), {
      day: 'numeric',
      month: 'long',
    });
  }

  protected async join(full: FullClass[]): Promise<void> {
    if (await this.dialogs.open<boolean>(JoinWaitlistDialogComponent, { full }))
      this.notify.success('waitlist.joined');
    // Closed without joining too: a refusal means that the classes had changed.
    await this.list.reload();
  }

  protected async leave(entry: MyWaitlistEntry): Promise<void> {
    const sure = await confirm(this.dialogs, {
      title: this.translate.instant('waitlist.leaveTitle', { class: classTitle(entry.class) }),
      message: this.list.value()!.can_join ? 'waitlist.leaveHelp' : 'waitlist.leaveHelpSchool',
      confirm: 'waitlist.leave',
      tone: 'danger',
    });
    if (sure) await this.action.run(() => this.api.leaveWaitlist(entry.id), 'waitlist.left');
  }
}
