import { Component, computed, inject, signal } from '@angular/core';
import { form, required } from '@angular/forms/signals';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { LanguageService } from '../../../../../core/language.service';
import {
  ClassSummary,
  DanceRole,
  SentEmails,
  TermPlaces,
  WaitlistEntry,
} from '../../../../../core/school.model';
import { WaitlistApiService } from '../../../../../core/waitlist-api.service';
import {
  holdDialogWhile,
  injectDialogData,
  injectDialogRef,
} from '../../../../../shared/dialog.service';
import { FORM } from '../../../../../shared/form.imports';
import { sendForm } from '../../../../../shared/forms/form-errors.utils';
import { keyedOptions, optionsFrom } from '../../../../../shared/forms/select/select.utils';
import { ROLES, classLabel } from '../../../../../shared/labels.utils';
import { firstTerm, fullFor, placeLabel } from '../waitlist-places.utils';
import { TellBoxComponent } from '../../../../../shared/forms/tell-box/tell-box.component';

export interface PlaceDialogData {
  entry: WaitlistEntry;
  danceClass: ClassSummary;
  /** The terms they can be enrolled in, with their places. */
  terms: TermPlaces[];
}

/** What the dialog closes with: the news that went out, null when they are not told. */
export interface Placed {
  emails: SentEmails | null;
}

/**
 * Enrols someone from the waiting list: in which term (the first with a place
 * for their role, at first), in the role they wait with unless changed, and telling them
 * unless unticked. A full class is only a warning, as in the rest of Enrolments.
 */
@Component({
  selector: 'app-place-dialog',
  host: { class: 'flex flex-col gap-6' },
  imports: [FORM, HlmButton, HlmDialogImports, TranslatePipe, TellBoxComponent],
  templateUrl: './place-dialog.component.html',
  styleUrl: './place-dialog.component.scss',
})
export class PlaceDialogComponent {
  protected readonly data = injectDialogData<PlaceDialogData>();
  protected readonly ref = injectDialogRef<Placed>();
  protected readonly held = holdDialogWhile(() => this.form().submitting());
  private readonly api = inject(WaitlistApiService);
  private readonly translate = inject(TranslateService);

  protected readonly name = classLabel(this.data.danceClass, inject(LanguageService).current());
  protected readonly partnered = this.data.danceClass.discipline.partnered;
  protected readonly roleOptions = keyedOptions(ROLES, 'roles.');
  protected readonly termOptions = optionsFrom(
    this.data.terms,
    (t): number | null => t.id,
    (t) => placeLabel(t, this.translate),
  );
  protected readonly error = signal('');
  private readonly model = signal<{
    term: number | null;
    role: DanceRole | null;
    notify: boolean;
  }>({
    term: firstTerm(this.data.terms, this.data.entry.role),
    role: this.data.entry.role,
    notify: true,
  });
  protected readonly form = form(
    this.model,
    (p) => {
      required(p.term);
      required(p.role, { when: () => this.partnered });
    },
    { submission: { action: (f) => sendForm(f, this.error, this.translate, () => this.save()) } },
  );
  /** What to say when the term chosen has no place left, or none for the role chosen. */
  protected readonly over = computed(() => {
    const { term, role } = this.model();
    const places = this.data.terms.find((t) => t.id === term);
    if (!places || !fullFor(places, role)) return null;
    const { capacity: max, taken } = places;
    return places.free
      ? { key: `waitlist.overRole.${role}`, params: {} }
      : { key: 'waitlist.over', params: { n: taken + 1, max, over: taken + 1 - max! } };
  });

  private async save(): Promise<void> {
    const { term, role, notify } = this.model();
    const { emails } = await this.api.givePlace(this.data.entry.id, {
      term_id: term!,
      role: this.partnered ? role : null,
      notify,
    });
    this.ref.close({ emails });
  }
}
