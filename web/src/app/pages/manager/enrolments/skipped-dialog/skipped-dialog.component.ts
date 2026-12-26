import { Component } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { SkippedEnrolment } from '../../../../core/school.model';
import {
  DialogService,
  injectDialogData,
  injectDialogRef,
} from '../../../../shared/dialog.service';
import { countKey } from '../../../../shared/labels.utils';

export interface SkippedDialogData {
  skipped: SkippedEnrolment[];
}

/** The enrolments that could not be copied into another term, each with why. */
@Component({
  selector: 'app-skipped-dialog',
  // The dialog frame spaces its direct children; this host is its only child.
  host: { class: 'flex flex-col gap-6' },
  imports: [HlmButton, HlmDialogImports, TranslatePipe],
  templateUrl: './skipped-dialog.component.html',
  styleUrl: './skipped-dialog.component.scss',
})
export class SkippedDialogComponent {
  protected readonly skipped = injectDialogData<SkippedDialogData>().skipped;
  protected readonly ref = injectDialogRef<void>();
  protected readonly titleKey = countKey('enrolments.skipped.title', this.skipped.length);
}

/** Shows them, if there are any, and waits until it is closed. */
export async function showSkipped(
  dialogs: DialogService,
  skipped: SkippedEnrolment[],
): Promise<void> {
  if (skipped.length) await dialogs.open(SkippedDialogComponent, { skipped }, 'md');
}
