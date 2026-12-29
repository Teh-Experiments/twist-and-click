import { Component, booleanAttribute, computed, inject, input, output } from '@angular/core';
import { LanguageService } from '../../../../../core/language.service';
import { SchoolClockService } from '../../../../../core/school-clock.service';
import { SessionService } from '../../../../../core/session.service';
import { DanceRole, Enrolment, PriceUnit, Term } from '../../../../../core/school.model';
import { weekdayNames } from '../../../../../shared/dates.utils';
import { disciplineTint } from '../../../../../shared/discipline-colour.utils';
import { changedRole, enrolmentSpan, isEnded } from '../../../../../shared/enrolment.utils';
import { SelectComponent } from '../../../../../shared/forms/select/select.component';
import { keyedOptions } from '../../../../../shared/forms/select/select.utils';
import { ROLES } from '../../../../../shared/labels.utils';
import { formatMoney, priceUnitOf } from '../../../../../shared/money.utils';
import {
  classPriceOptions,
  inBundle,
  planChoices,
  priceEach,
} from '../../../../../shared/plan-options.utils';
import { UI } from '../../../../../shared/ui.imports';

/**
 * A student's classes of one term, for managers: style and level, day, time,
 * room and role, the dates when they do not cover the whole term, and a
 * button to take them out (or, for one that ended, to delete it). When
 * `editable`, the role, the price option (if the term has several) and the
 * dates can be changed in the row, as in Enrolments, and a button moves them
 * to another class.
 */
@Component({
  selector: 'app-student-classes',
  imports: [UI, SelectComponent],
  host: { class: 'block' },
  templateUrl: './student-classes.component.html',
  styleUrl: './student-classes.component.scss',
})
export class StudentClassesComponent {
  private readonly language = inject(LanguageService);
  private readonly today = inject(SchoolClockService).today;
  private readonly session = inject(SessionService);

  readonly items = input.required<Enrolment[]>();
  readonly editable = input(false, { transform: booleanAttribute });
  /** For their price options, when editable. */
  readonly terms = input<Term[]>([]);
  readonly remove = output<Enrolment>();
  readonly editDates = output<Enrolment>();
  readonly changeRole = output<{ e: Enrolment; role: DanceRole }>();
  readonly changePlan = output<{ e: Enrolment; unit: PriceUnit }>();
  /** To another class of the same term. */
  readonly move = output<Enrolment>();
  /** Choose, change or unlink their partner in the class. */
  readonly editPartner = output<Enrolment>();

  protected readonly money = (amount: number) =>
    formatMoney(amount, this.session.school()?.currency ?? 'EUR', this.language.current());
  protected readonly roleOptions = keyedOptions(ROLES, 'roles.');

  private readonly weekdays = computed(() => weekdayNames(this.language.current(), 'short'));
  /** Their classes that count towards a bundle of the term, by term and way of paying. */
  private readonly bundled = computed(() => {
    const today = this.today();
    const together = this.items().filter((e) => !isEnded(e, today) && inBundle(e, this.termOf(e)));
    return new Set(
      together
        .filter((e) => {
          const term = this.termOf(e);
          const unit = priceUnitOf(e, term);
          const n = new Set(
            together
              .filter((o) => o.term_id === e.term_id && priceUnitOf(o, term) === unit)
              .map((o) => o.dance_class_id),
          ).size;
          return term?.bundles?.some((b) => b.price_unit === unit && b.classes <= n);
        })
        .map((e) => e.id),
    );
  });
  protected readonly rows = computed(() =>
    this.items().map((e) => {
      const dates = enrolmentSpan(e, this.language.current(), this.today());
      const term = this.termOf(e);
      const prices = classPriceOptions(term, e.dance_class_id);
      const open = this.editable() && !dates.ended;
      const partner = !dates.ended ? (e.partner ?? null) : null;
      return {
        e,
        tint: disciplineTint(e.class!.discipline),
        weekday: this.weekdays()[e.class!.weekday - 1],
        dates,
        /** Out of the class, or still in it with another role. */
        leftKey: changedRole(e, this.items(), this.today())
          ? 'enrolments.changedRole'
          : 'enrolments.leftOn',
        pickRole: open && e.class!.discipline.partnered,
        /** Partnered and still running: its partner shows, and can be chosen when editable. */
        partner,
        plans: open && prices.length > 1 ? planChoices(prices, this.money, !!partner) : null,
        /** The only price there is, when there is nothing to choose. */
        price:
          open && prices.length === 1
            ? { unit: prices[0].price_unit, amount: priceEach(prices[0], !!partner) }
            : null,
        /** Charged with their other classes, so not what this one costs alone. */
        bundled: open && this.bundled().has(e.id),
        plan: priceUnitOf(e, term),
      };
    }),
  );

  private termOf(e: Enrolment): Term | undefined {
    return this.terms().find((t) => t.id === e.term_id);
  }
}
