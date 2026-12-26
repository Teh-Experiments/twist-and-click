import { Component, computed, inject, input } from '@angular/core';
import { initials } from '../../student-avatar.utils';
import { SessionService } from '../../../core/session.service';

/** The school's logo, or its initials on the accent colour when it has no logo. */
@Component({
  selector: 'app-school-logo',
  host: { class: 'inline-flex shrink-0' },
  templateUrl: './school-logo.component.html',
  styleUrl: './school-logo.component.scss',
})
export class SchoolLogoComponent {
  protected readonly session = inject(SessionService);
  readonly size = input(32);

  protected readonly initials = computed(() => initials(this.session.school()?.name ?? '') || '·');
}
