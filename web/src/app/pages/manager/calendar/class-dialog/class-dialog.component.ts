import { Component, computed, effect, inject, signal } from '@angular/core';
import { form, min, required } from '@angular/forms/signals';
import { NgIcon } from '@ng-icons/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { LanguageService } from '../../../../core/language.service';
import { SetupApiService } from '../../../../core/setup-api.service';
import { StaffApiService } from '../../../../core/staff-api.service';
import { SchoolClockService } from '../../../../core/school-clock.service';
import { DanceClass, DanceClassInput } from '../../../../core/school.model';
import { changesOf } from '../../../../shared/changes.utils';
import { weekdayNames } from '../../../../shared/dates.utils';
import { dialogAction } from '../../../../shared/dialog-action.utils';
import {
  holdDialogWhile,
  injectDialogData,
  injectDialogRef,
} from '../../../../shared/dialog.service';
import { FORM } from '../../../../shared/form.imports';
import { sendForm } from '../../../../shared/forms/form-errors.utils';
import { optionsFrom } from '../../../../shared/forms/select/select.utils';
import { SelectOption } from '../../../../shared/forms/select/select.component';
import { ClassFromComponent } from './class-from/class-from.component';
import { ClassSavingService } from './class-saving.service';
import { changesSchedule, openingDate, startsLater } from './class-schedule.utils';
import { loader } from '../../../../shared/loader.utils';
import { ListSkeletonComponent } from '../../../../shared/ui/list-skeleton/list-skeleton.component';
import { LoadFailedComponent } from '../../../../shared/ui/load-failed/load-failed.component';
import { TellBoxComponent } from '../../../../shared/forms/tell-box/tell-box.component';

export interface ClassDialogData {
  /** The class to edit; missing when creating one. */
  danceClass?: DanceClass;
  /** Defaults for a new class, e.g. the weekday column it was added from. */
  defaults?: Partial<DanceClassInput>;
}

/** The form's value: a class, with nothing chosen yet as null. */
type ClassModel = Omit<
  DanceClassInput,
  'discipline_id' | 'level_id' | 'room_id' | 'teacher_name' | 'teacher_ids' | 'notify'
> & {
  discipline_id: number | null;
  level_id: number | null;
  room_id: number | null;
  duration_minutes: number | null;
  teacher_name: string;
  from: string;
};

/** What is no longer in use stays in the list, but can't be chosen. */
const choose = (
  all: { id: number; name: string; active: boolean }[] = [],
): SelectOption<number | null>[] =>
  all.map((x) => ({ value: x.id, label: x.name, disabled: !x.active }));

/**
 * Create or edit a weekly class, from the Calendar or a class date. It says
 * that it changes the class every week, and from which date. Tells the person
 * what was saved and closes with true when something changed.
 */
@Component({
  selector: 'app-class-dialog',
  // The dialog frame spaces its direct children; this host is its only child.
  host: { class: 'flex flex-col gap-6' },
  imports: [
    FORM,
    ClassFromComponent,
    ListSkeletonComponent,
    LoadFailedComponent,
    HlmButton,
    HlmDialogImports,
    HlmDropdownMenuImports,
    TranslatePipe,
    NgIcon,
    TellBoxComponent,
  ],
  templateUrl: './class-dialog.component.html',
  styleUrl: './class-dialog.component.scss',
})
export class ClassDialogComponent {
  protected readonly data = injectDialogData<ClassDialogData>();
  protected readonly ref = injectDialogRef<boolean>();
  protected readonly held = holdDialogWhile(() => this.action.busy() || this.form().submitting());
  private readonly api = inject(StaffApiService);
  private readonly setupApi = inject(SetupApiService);
  private readonly saving = inject(ClassSavingService);
  private readonly today = inject(SchoolClockService).today;
  private readonly translate = inject(TranslateService);
  private readonly language = inject(LanguageService);

  protected readonly error = signal('');
  private readonly action = dialogAction(this.error);
  protected readonly weekdays = computed(() => weekdayNames(this.language.current()));
  /** The school's teacher accounts. Without them the class can still be saved, its teachers as they are. */
  protected readonly teachers = loader(async () => (await this.api.teachers()).data);
  /** The accounts ticked for this class. */
  private readonly teachersBefore = this.data.danceClass?.teachers.map((t) => t.id) ?? [];
  protected readonly teacherIds = signal(this.teachersBefore);
  /** Active teachers, plus inactive ones the class still has. */
  protected readonly teacherChoices = computed(() =>
    (this.teachers.value() ?? []).filter((t) => t.active || this.teacherIds().includes(t.id)),
  );
  /** The chosen teachers' names, as the dropdown shows them closed. */
  protected readonly teacherSummary = computed(() =>
    this.teacherChoices()
      .filter((t) => this.teacherIds().includes(t.id))
      .map((t) => t.name)
      .join(', '),
  );

  /** What can be chosen. A new class starts in the first room. */
  protected readonly choices = loader(async () => {
    const [disciplines, rooms] = await Promise.all([
      this.setupApi.disciplines(),
      this.setupApi.rooms(),
    ]);
    this.model.update((m) => ({ ...m, room_id: m.room_id ?? rooms[0]?.id ?? null }));
    return { disciplines, rooms };
  });
  private readonly before = this.initial();
  private readonly model = signal(this.before);
  protected readonly form = form(
    this.model,
    (p) => {
      required(p.discipline_id);
      required(p.level_id);
      required(p.room_id);
      required(p.starts_at);
      required(p.duration_minutes);
      min(p.duration_minutes, 15);
      required(p.from);
    },
    {
      submission: {
        action: (f) => sendForm(f, this.error, this.translate, () => this.save()),
      },
    },
  );

  protected readonly levels = computed(
    () =>
      this.choices.value()?.disciplines.find((d) => d.id === this.form.discipline_id().value())
        ?.levels ?? [],
  );
  protected readonly levelOptions = computed(() =>
    optionsFrom(
      this.levels(),
      (l): number | null => l.id,
      (l) => l.name,
    ),
  );
  protected readonly disciplineOptions = computed(() => choose(this.choices.value()?.disciplines));
  protected readonly roomOptions = computed(() => choose(this.choices.value()?.rooms));
  protected readonly weekdayOptions = computed(() =>
    this.weekdays().map((label, i) => ({ value: i + 1, label })),
  );

  /** The class has not started, so the date is its first day. */
  protected readonly starting = startsLater(this.data.danceClass, this.today());
  /** Saving changes when or where an active class is held: its people can be told. */
  protected readonly changed = computed(() => {
    const c = this.data.danceClass;
    const value = this.model();
    return !!c && value.active && changesSchedule(c, value, this.today());
  });
  /** The accounts ticked are not the ones it has. */
  protected readonly teachersPicked = computed(() => {
    const ids = this.teacherIds();
    return (
      ids.length !== this.teachersBefore.length ||
      ids.some((id) => !this.teachersBefore.includes(id))
    );
  });
  /** Only who teaches an active class changes: the ones who join or leave it can be told. */
  protected readonly teachersChanged = computed(
    () => !!this.data.danceClass && this.model().active && this.teachersPicked() && !this.changed(),
  );
  protected readonly notify = signal(true);

  constructor() {
    // A different discipline means a different list of levels.
    effect(() => {
      if (!this.choices.value()) return;
      const level = this.form.level_id().value();
      if (level !== null && !this.levels().some((l) => l.id === level))
        this.form.level_id().value.set(null);
    });
  }

  private initial(): ClassModel {
    const c = this.data.danceClass;
    const d = this.data.defaults ?? {};
    const pick = <K extends Exclude<keyof ClassModel, 'from'>>(key: K, fallback: ClassModel[K]) =>
      (c?.[key] ?? d[key] ?? fallback) as ClassModel[K];
    return {
      discipline_id: pick('discipline_id', null),
      level_id: pick('level_id', null),
      room_id: pick('room_id', null),
      weekday: pick('weekday', 1),
      starts_at: pick('starts_at', '19:00'),
      duration_minutes: pick('duration_minutes', 60),
      teacher_name: pick('teacher_name', ''),
      open_spots_blocked: pick('open_spots_blocked', false),
      active: pick('active', true),
      from: openingDate(c, this.today(), d.from),
    };
  }

  protected toggleTeacher(id: number, on: boolean): void {
    this.teacherIds.update((ids) => (on ? [...ids, id] : ids.filter((i) => i !== id)));
  }

  /** Creates or updates the class and closes, unless the person stops at a question. */
  private async save(): Promise<void> {
    const value = {
      ...(this.model() as DanceClassInput),
      // Only once the list is known, so a failed load never takes teachers off.
      ...(this.teachers.value() ? { teacher_ids: this.teacherIds() } : {}),
    };
    const current = this.data.danceClass;
    const saved = current
      ? await this.saving.update(current.id, this.changesTo(current, value))
      : await this.saving.create(value);
    if (saved) this.ref.close(true);
  }

  /** Only what was changed here, so what another manager saved meanwhile stays. */
  private changesTo(current: DanceClass, value: DanceClassInput): Partial<DanceClassInput> {
    const before = { ...(this.before as DanceClassInput), teacher_ids: this.teachersBefore };
    return {
      ...changesOf(value, before),
      ...(changesSchedule(current, this.model(), this.today()) ? { from: value.from } : {}),
      ...(this.changed() || this.teachersChanged() ? { notify: this.notify() } : {}),
    };
  }

  protected cancelChange(): Promise<void> {
    return this.act(() => this.saving.cancelChange(this.data.danceClass!));
  }

  protected remove(): Promise<void> {
    return this.act(() => this.saving.remove(this.data.danceClass!.id));
  }

  /** Runs what a button other than Save does, and closes once it is done. */
  private act(action: () => Promise<boolean>): Promise<void> {
    return this.action.run(action, () => this.ref.close(true));
  }
}
