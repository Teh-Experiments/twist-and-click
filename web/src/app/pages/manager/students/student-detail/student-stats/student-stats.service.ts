import { Injectable, inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { LanguageService } from '../../../../../core/language.service';
import { StudentStats } from '../../../../../core/school.model';
import { formatDate } from '../../../../../shared/dates.utils';
import { classLabel } from '../../../../../shared/labels.utils';
import { StatsColumn } from '../../../../../shared/stats-table/stats-table.model';
import { classLink } from '../../../stats/stats.service';

type StudentClass = StudentStats['classes'][number];
type StudentSpot = StudentStats['spots'][number];

/** The columns of the two tables in one student's statistics. */
@Injectable({ providedIn: 'root' })
export class StudentStatsService {
  private readonly translate = inject(TranslateService);
  private readonly language = inject(LanguageService);

  /** One student, class by class. All terms list the terms under the class. */
  classColumns(st: StudentStats): StatsColumn<StudentClass>[] {
    return [
      {
        key: 'class',
        label: 'stats.class',
        type: 'name',
        value: (c) => classLabel(c.class, this.language.current()),
        link: (c) => classLink(c.class.id, st.term?.id),
        detail: (c) => (st.term ? null : c.terms.join(' · ')),
      },
      { key: 'attendance', label: 'stats.attendance', type: 'percent', value: (c) => c.attendance },
      {
        key: 'role',
        label: 'stats.role',
        type: 'text',
        value: (c) => (c.role ? this.t('roles.' + c.role) : null),
      },
      { key: 'sessions', label: 'stats.sessions', type: 'count', value: (c) => c.sessions },
      { key: 'absences', label: 'stats.absences', type: 'count', value: (c) => c.absences },
      { key: 'late', label: 'stats.late', type: 'count', value: (c) => c.late },
    ];
  }

  /** The open spots one student covered, latest first. */
  spotColumns(): StatsColumn<StudentSpot>[] {
    const lang = this.language.current();
    return [
      {
        key: 'date',
        label: 'stats.date',
        type: 'name',
        value: (s) => s.date,
        text: (s) =>
          formatDate(s.date, lang, {
            weekday: 'short',
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          }),
        link: (s) => ({ path: ['/manager/sessions', s.session_id] }),
      },
      {
        key: 'class',
        label: 'stats.class',
        type: 'label',
        value: (s) => classLabel(s.class, this.language.current()),
      },
      { key: 'role', label: 'stats.role', type: 'text', value: (s) => this.t('roles.' + s.role) },
    ];
  }

  private t(key: string): string {
    return this.translate.instant(key);
  }
}
