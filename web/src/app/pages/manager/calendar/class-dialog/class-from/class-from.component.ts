import { Component, computed, effect, inject, input, model, output } from '@angular/core';
import { FieldTree } from '@angular/forms/signals';
import { TranslatePipe } from '@ngx-translate/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { ClassesApiService } from '../../../../../core/classes-api.service';
import { LanguageService } from '../../../../../core/language.service';
import { DanceClass } from '../../../../../core/school.model';
import { FORM } from '../../../../../shared/form.imports';
import { loader } from '../../../../../shared/loader.utils';
import { changeTexts, countKey } from '../../../../../shared/labels.utils';

/**
 * From which date a weekly class starts or changes, how many students a new
 * day, time or room reaches and whether to email them, and the change that
 * is already waiting for its day, with a button to take it back.
 */
@Component({
  selector: 'app-class-from',
  imports: [FORM, HlmButton, TranslatePipe],
  templateUrl: './class-from.component.html',
  styleUrl: './class-from.component.scss',
})
export class ClassFromComponent {
  readonly field = input.required<FieldTree<string>>();
  /** The class being edited; missing for a new one. */
  readonly danceClass = input<DanceClass>();
  /** The class has not started: the date is its first day. */
  readonly starting = input(false);
  /** The form changes when or where the class is held. */
  readonly changed = input(false);
  readonly notify = model(true);
  readonly cancelChange = output<void>();

  private readonly api = inject(ClassesApiService);
  private readonly language = inject(LanguageService);

  /** The class and the date to count the students for; empty while nothing they notice changes. */
  private readonly asked = computed(() => {
    const id = this.danceClass()?.id;
    const from = this.field()().value();
    return id && from && this.changed() ? `${id} ${from}` : '';
  });
  private readonly counted = loader(
    () => this.asked(),
    async (asked) => {
      const [id, from] = asked.split(' ');
      return asked ? this.api.reach(Number(id), from) : null;
    },
    { keep: true },
  );
  /** Nothing is said when they could not be counted. */
  protected readonly reach = computed(() => this.counted.value() ?? null);
  protected readonly reachKey = computed(() => {
    const n = this.reach()?.students ?? 0;
    return n ? countKey('timetable.reach', n) : 'timetable.reach.zero';
  });
  /** The change waiting for its day, in words. */
  protected readonly planned = computed(() =>
    changeTexts(this.danceClass()?.schedule_change, this.language.current()),
  );

  constructor() {
    // Nothing to ask for, so saving does not complain that no email went out.
    effect(() => {
      if (this.reach()?.mail_configured === false) this.notify.set(false);
    });
  }
}
