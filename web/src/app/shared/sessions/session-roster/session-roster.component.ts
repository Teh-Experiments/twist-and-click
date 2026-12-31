import { Component, computed, input, output } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import {
  CoveringStudent,
  OpenSpotCount,
  RosterSession,
  RosterStudent,
  SessionVisitor,
} from '../../../core/school.model';
import { PartnerLineComponent } from '../../partners/partner-line/partner-line.component';
import { countKey } from '../../labels.utils';
import { UI } from '../../ui.imports';
import { RosterVisitorComponent } from './roster-visitor/roster-visitor.component';
import { rosterColumns, toldAbsence } from './session-roster.utils';

/**
 * Who is coming to a class date, in a column per role with those covering an
 * open spot and the visitors inside it, then those not coming. Once the date is held it speaks
 * in the past: who came, who didn't. A cancelled date says who was expected.
 */
@Component({
  selector: 'app-session-roster',
  imports: [UI, RouterLink, NgTemplateOutlet, PartnerLineComponent, RosterVisitorComponent],
  host: { class: 'flex flex-col gap-8' },
  templateUrl: './session-roster.component.html',
  styleUrl: './session-roster.component.scss',
})
export class SessionRosterComponent {
  readonly session = input.required<RosterSession>();
  /**
   * A teacher's view: names without links, no spot to release, and they can
   * only take back what they recorded or a "Didn't come".
   */
  readonly teacher = input(false);
  /** The date has already started. */
  readonly held = input(false);
  /** The roster shares the row with the figures, so the role columns wait for 1280 px. */
  readonly split = input(false);
  readonly busy = input(false);
  /** The role still short, when a manager can fill it by hand. */
  readonly missing = input<OpenSpotCount | null>(null);

  readonly markAbsent = output<RosterStudent>();
  readonly removeAbsence = output<RosterStudent>();
  readonly release = output<CoveringStudent>();
  /** Look for someone to fill the missing role. */
  readonly cover = output<void>();

  /** Write down someone who comes to this date only. */
  readonly addVisitor = output<void>();
  readonly removeVisitor = output<SessionVisitor>();
  /** Change what a visitor pays (managers). */
  readonly priceVisitor = output<SessionVisitor>();

  protected readonly countKey = countKey;
  protected readonly columns = computed(() => rosterColumns(this.session()));
  /** Not held: nobody is coming, and the notices don't count. */
  protected readonly cancelled = computed(() => this.session().status === 'cancelled');
  protected readonly absent = computed(() =>
    this.session().students.filter((st) => toldAbsence(this.session(), st)),
  );

  protected readonly onPause = computed(
    () => new Set(this.session().paused.map((st) => st.user_id)),
  );

  /** How many a column has. Without roles that is the class's own figure, which keeps the visitors apart. */
  protected figure(col: ReturnType<typeof rosterColumns>[number]): string {
    const own = col.students.length + col.covering.length;
    const visitors = col.visitors.length;
    if (this.columns().length > 1) return String(own + visitors);
    return visitors ? `${own} +${visitors}` : String(own);
  }

  /** Some absences are for the student or the school to take back, and the teacher is told. */
  protected readonly notTheirs = computed(() =>
    this.absent().some((st) => !st.absence!.mine && !this.canRemove(st)),
  );

  /** A notice they wrote down themselves can be taken back only until the class starts. */
  protected readonly tooLate = computed(() =>
    this.absent().some((st) => st.absence!.mine && !this.canRemove(st)),
  );

  /** A notice the student gave is for them or the school to take back. */
  protected canRemove(st: RosterStudent): boolean {
    const notice = st.absence;
    return !this.teacher() || !!notice?.no_show || (!!notice?.mine && !this.held());
  }
}
