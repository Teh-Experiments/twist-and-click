import { Component, computed, input, output } from '@angular/core';
import { SessionVisitor } from '../../../../core/school.model';
import { schoolMoney } from '../../../money.utils';
import { UI } from '../../../ui.imports';

/**
 * Someone who comes to one class date only, in the roster: their name and
 * note, what they pay (for a manager to see and change) and taking them off.
 */
@Component({
  selector: 'app-roster-visitor',
  imports: [UI],
  host: { class: 'flex items-center gap-3' },
  templateUrl: './roster-visitor.component.html',
  styleUrl: './roster-visitor.component.scss',
})
export class RosterVisitorComponent {
  readonly visitor = input.required<SessionVisitor>();
  /** What the class charges for a single class, when it has a price. */
  readonly classPrice = input.required<number | null>();
  /** A teacher sees no prices, and takes off only those they added. */
  readonly teacher = input(false);
  readonly busy = input(false);

  readonly remove = output<void>();
  readonly changePrice = output<void>();

  protected readonly money = schoolMoney();
  /** Their own price, else the class's; null = neither. */
  protected readonly pays = computed(() => this.visitor().price ?? this.classPrice());
}
