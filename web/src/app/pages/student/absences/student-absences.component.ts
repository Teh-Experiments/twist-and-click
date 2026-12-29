import { Component, computed, inject } from '@angular/core';
import { LanguageService } from '../../../core/language.service';
import { SchoolClockService } from '../../../core/school-clock.service';
import { RecapsService } from '../../../core/recaps.service';
import { StudentApiService } from '../../../core/student-api.service';
import { Absence } from '../../../core/school.model';
import { AbsenceListComponent } from '../../../shared/absence-list/absence-list.component';
import { RecoveriesComponent } from '../../../shared/recoveries/recoveries.component';
import { formatDate } from '../../../shared/dates.utils';
import { SchoolContactComponent } from '../../../shared/school-contact/school-contact.component';
import { actionRunner } from '../../../shared/action-runner.utils';
import { UI } from '../../../shared/ui.imports';
import { AwayService } from '../away/away.service';
import { loader } from '../../../shared/loader.utils';
import { countKey } from '../../../shared/labels.utils';

/** Recoveries (with those used), the school's limit if any, then upcoming notices (which can be withdrawn), then past ones by month. */
@Component({
  selector: 'app-student-absences-page',
  imports: [UI, AbsenceListComponent, RecoveriesComponent, SchoolContactComponent],
  templateUrl: './student-absences.component.html',
  styleUrl: './student-absences.component.scss',
})
export class StudentAbsencesComponent {
  protected readonly countKey = countKey;
  private readonly api = inject(StudentApiService);
  private readonly away = inject(AwayService);
  protected readonly language = inject(LanguageService);
  /** Past dates with a recap video link to it. */
  protected readonly recaps = inject(RecapsService).bySession;

  protected readonly loaded = loader(
    () => true,
    () => this.api.absences(),
  );
  protected readonly absences = computed<Absence[]>(() => this.loaded.value()?.data ?? []);
  protected readonly limit = computed(() => this.loaded.value()?.absence_limit ?? null);
  protected readonly hours = computed(() => this.loaded.value()?.notice_hours ?? 4);

  private readonly now = inject(SchoolClockService).now;
  protected readonly upcoming = computed(() =>
    this.absences()
      .filter((a) => Date.parse(a.session.ends_at) > this.now())
      .reverse(),
  );
  protected readonly pastByMonth = computed(() => {
    const groups: { month: string; label: string; items: Absence[] }[] = [];
    for (const a of this.absences().filter((a) => Date.parse(a.session.ends_at) <= this.now())) {
      const month = a.session.date.slice(0, 7);
      let group = groups.find((g) => g.month === month);
      if (!group) {
        group = {
          month,
          label: formatDate(month + '-01', this.language.current(), {
            month: 'long',
            year: 'numeric',
          }),
          items: [],
        };
        groups.push(group);
      }
      group.items.push(a);
    }
    return groups;
  });

  /** Past absences before the latest month, which fold away. */
  protected readonly olderCount = computed(() =>
    this.pastByMonth()
      .slice(1)
      .reduce((n, g) => n + g.items.length, 0),
  );

  private readonly action = actionRunner(() => this.loaded.reload());
  protected readonly busy = this.action.busy;

  /** One notice for all their classes between two dates. */
  async goAway(): Promise<void> {
    if (await this.away.open()) await this.loaded.reload();
  }

  async withdraw(a: Absence): Promise<void> {
    await this.action.run(() => this.api.withdrawAbsence(a.session.id), 'absences.withdrawn');
  }
}
