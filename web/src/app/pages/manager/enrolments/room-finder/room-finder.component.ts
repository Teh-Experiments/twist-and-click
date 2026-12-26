import { Component, computed, input, model } from '@angular/core';
import { ClassWithCounts } from '../../../../core/school.model';
import { FORM } from '../../../../shared/form.imports';
import { SelectOption } from '../../../../shared/forms/select/select.component';
import { UI } from '../../../../shared/ui.imports';
import { FinderRole, RoomSearch } from './room-finder.utils';
import { classTitle } from '../../../../shared/labels.utils';

/**
 * "Find a place": the level and the role of a student someone asks about.
 * The page then lists the classes by how well they suit them.
 */
@Component({
  selector: 'app-room-finder',
  imports: [UI, FORM],
  host: { class: 'block' },
  templateUrl: './room-finder.component.html',
  styleUrl: './room-finder.component.scss',
})
export class RoomFinderComponent {
  readonly classes = input.required<ClassWithCounts[]>();
  readonly search = model.required<RoomSearch>();

  /** Every level that has a class, under its discipline, the easiest first. */
  protected readonly levels = computed<SelectOption<number | null>[]>(() => {
    const byId = new Map(this.classes().map((c) => [c.level.id, c]));
    const sorted = [...byId.values()].sort(
      (a, b) =>
        a.discipline.name.localeCompare(b.discipline.name) || a.level.position - b.level.position,
    );
    return [
      { value: null, key: 'enrolments.finder.anyLevel' },
      ...sorted.map((c) => ({
        value: c.level.id,
        label: classTitle(c),
      })),
    ];
  });
  /** Off for a level danced without partners. */
  protected readonly solo = computed(() => {
    const id = this.search().levelId;
    return !!id && this.classes().find((c) => c.level.id === id)?.discipline.partnered === false;
  });
  protected readonly roles: SelectOption<FinderRole | null>[] = [
    { value: null, key: 'enrolments.finder.anyRole' },
    { value: 'leader', key: 'roles.leader' },
    { value: 'follower', key: 'roles.follower' },
  ];
  protected readonly active = computed(() => !!this.search().levelId || !!this.search().role);

  protected change(change: Partial<RoomSearch>): void {
    this.search.update((s) => ({ ...s, ...change }));
    if (this.solo()) this.search.update((s) => ({ ...s, role: null }));
  }
}
