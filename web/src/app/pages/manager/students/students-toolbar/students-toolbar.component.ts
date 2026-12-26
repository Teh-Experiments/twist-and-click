import { Component, effect, input, output, signal, untracked } from '@angular/core';
import { form } from '@angular/forms/signals';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { FORM } from '../../../../shared/form.imports';
import { MultiSelectComponent } from '../../../../shared/forms/multi-select/multi-select.component';
import { SelectOption } from '../../../../shared/forms/select/select.component';
import { UI } from '../../../../shared/ui.imports';

/**
 * The filters over the students list: the search box, the term the figures
 * are for, the disciplines, and a button that clears them all. The search
 * goes out once typing pauses; the page keeps every value in the address.
 */
@Component({
  selector: 'app-students-toolbar',
  imports: [UI, FORM, HlmInputGroupImports, MultiSelectComponent],
  host: { class: 'flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center' },
  templateUrl: './students-toolbar.component.html',
  styleUrl: './students-toolbar.component.scss',
})
export class StudentsToolbarComponent {
  /** The search in force, from the address. */
  readonly query = input('');
  readonly termOptions = input<SelectOption<number>[]>([]);
  /** The term the select shows. */
  readonly termId = input<number | null>(null);
  readonly disciplineOptions = input<SelectOption<number>[]>([]);
  readonly disciplineIds = input<number[]>([]);
  /** Whether any filter is on, for the clear button. */
  readonly filtered = input(false);

  readonly queryChange = output<string>();
  readonly termChange = output<number | null>();
  readonly disciplinesChange = output<number[]>();
  readonly cleared = output<void>();

  protected readonly search = form(signal({ text: '' }));
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    // The address changed the search (Back, or a link): show it in the box.
    effect(() => {
      const query = this.query();
      untracked(() => {
        if (this.search.text().value().trim() !== query.trim()) this.search.text().value.set(query);
      });
    });
  }

  protected searchChanged(): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.queryChange.emit(this.search.text().value()), 250);
  }

  protected clear(): void {
    clearTimeout(this.timer);
    this.search.text().value.set('');
    this.cleared.emit();
  }
}
