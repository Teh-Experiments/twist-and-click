import { Component, computed, inject, input, model, output, signal } from '@angular/core';
import { email, form, required } from '@angular/forms/signals';
import { TranslateService } from '@ngx-translate/core';
import { LanguageService } from '../../../core/language.service';
import { FORM } from '../../../shared/form.imports';
import { sendForm } from '../../../shared/forms/form-errors.utils';
import { strongPassword } from '../../../shared/forms/password.validators';
import { SelectOption } from '../../../shared/forms/select/select.component';
import { keyedOptions } from '../../../shared/forms/select/select.utils';
import { TimeZoneSelectComponent } from '../../../shared/forms/time-zone-select/time-zone-select.component';
import { PasswordRulesComponent } from '../../../shared/ui/password-rules/password-rules.component';
import { UI } from '../../../shared/ui.imports';
import { InstallDraft } from '../install-draft.utils';

/** What the last step asks. The language is null while it is the wizard's. */
export type InstallSchool = InstallDraft['school'] & { manager_password: string };

/**
 * The wizard's last step: the school, its first manager and whether to load
 * an example school. The wizard keeps what is typed and does the installing.
 */
@Component({
  selector: 'app-install-school',
  imports: [UI, FORM, PasswordRulesComponent, TimeZoneSelectComponent],
  templateUrl: './install-school.component.html',
  styleUrl: './install-school.component.scss',
})
export class InstallSchoolComponent {
  private readonly translate = inject(TranslateService);
  private readonly language = inject(LanguageService);

  readonly school = model.required<InstallSchool>();
  readonly languages = input.required<SelectOption<string>[]>();
  readonly install = input.required<() => Promise<void>>();
  readonly back = output<void>();

  /** The example schools the install can load, each with its own skin. */
  protected readonly demoSchools = keyedOptions(
    ['swingeando', 'bosque', 'cabaret'],
    'install.demoSchools.',
  );
  /** The school's language is the wizard's, until another is picked for it. */
  protected readonly locale = computed(() => this.school().locale ?? this.language.current());

  protected readonly error = signal('');
  protected readonly form = form(
    this.school,
    (p) => {
      required(p.school_name);
      required(p.timezone);
      required(p.manager_name);
      required(p.manager_email);
      email(p.manager_email);
      required(p.manager_password);
      strongPassword(p.manager_password);
    },
    {
      submission: { action: (f) => sendForm(f, this.error, this.translate, this.install()) },
    },
  );
}
