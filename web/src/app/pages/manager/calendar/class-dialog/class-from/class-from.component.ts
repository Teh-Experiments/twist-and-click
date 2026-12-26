import { Component, computed, effect, inject, input, model, output, signal } from '@angular/core';
import { FieldTree } from '@angular/forms/signals';
import { TranslatePipe } from '@ngx-translate/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { ClassReach, ClassesApiService } from '../../../../../core/classes-api.service';
import { LanguageService } from '../../../../../core/language.service';
import { DanceClass } from '../../../../../core/school.model';
import { FORM } from '../../../../../shared/form.imports';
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

  protected readonly reach = signal<ClassReach | null>(null);
  protected readonly reachKey = computed(() => {
    const n = this.reach()?.students ?? 0;
    return n ? countKey('timetable.reach', n) : 'timetable.reach.zero';
  });
  /** The change waiting for its day, in words. */
  protected readonly planned = computed(() =>
    changeTexts(this.danceClass()?.schedule_change, this.language.current()),
  );

  constructor() {
    effect(() => {
      const id = this.danceClass()?.id;
      const from = this.field()().value();
      if (id && from && this.changed()) void this.load(id, from);
      else this.reach.set(null);
    });
  }

  private async load(id: number, from: string): Promise<void> {
    const reach = await this.api.reach(id, from).catch(() => null);
    // Another date may have been chosen while this one loaded.
    if (this.field()().value() !== from || !this.changed()) return;
    this.reach.set(reach);
    // Nothing to ask for, so saving does not complain that no email went out.
    if (reach && !reach.mail_configured) this.notify.set(false);
  }
}
