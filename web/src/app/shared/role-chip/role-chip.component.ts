import { Component, input } from '@angular/core';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { DanceRole } from '../../core/models/enrolments.model';
import { UI } from '../ui.imports';

/** A student's role in a class, which says what it means when tapped. */
@Component({
  selector: 'app-role-chip',
  imports: [UI, HlmPopoverImports],
  host: { class: 'inline-flex shrink-0' },
  templateUrl: './role-chip.component.html',
  styleUrl: './role-chip.component.scss',
})
export class RoleChipComponent {
  readonly role = input.required<DanceRole>();
  /** The classes that give the chip its size and colours where it is. */
  readonly look = input('');
}
