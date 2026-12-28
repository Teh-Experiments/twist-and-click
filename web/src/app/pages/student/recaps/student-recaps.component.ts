import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { Router } from '@angular/router';
import { RecapsService } from '../../../core/recaps.service';
import { SelectComponent, SelectOption } from '../../../shared/forms/select/select.component';
import { RecapCardComponent } from '../../../shared/recaps/recap-card/recap-card.component';
import { UI } from '../../../shared/ui.imports';
import { loader } from '../../../shared/loader.utils';
import { classTitle, countKey } from '../../../shared/labels.utils';

/**
 * Recaps: the videos and notes of the student's past classes, newest class first. With
 * several classes a list picks one, and "Missed" keeps only the dates they
 * did not come to. Opening the page takes the "new" dot off the menu.
 */
@Component({
  selector: 'app-student-recaps-page',
  imports: [UI, SelectComponent, RecapCardComponent],
  templateUrl: './student-recaps.component.html',
  styleUrl: './student-recaps.component.scss',
})
export class StudentRecapsComponent {
  protected readonly countKey = countKey;
  protected readonly store = inject(RecapsService);
  private readonly router = inject(Router);

  /** From the address: a class's id, and 1 for the missed ones. */
  readonly of = input<string>();
  readonly missed = input<string>();
  /** The class chosen in the list; null for all. */
  protected readonly classId = linkedSignal(() => Number(this.of()) || null);
  protected readonly onlyMissed = linkedSignal(() => this.missed() === '1');
  /** Ids that were new when the page opened, so their mark stays while it is open. */
  private readonly freshIds = signal<Set<number>>(new Set());

  protected readonly opening = loader(
    () => true,
    async () => {
      await this.store.refresh();
      const fresh = this.store.fresh();
      this.freshIds.set(new Set(fresh.map((r) => r.id)));
      if (fresh.length) await this.store.markSeen();
    },
  );

  protected readonly classes = computed<SelectOption<number | null>[]>(() => {
    const names = new Map(
      this.store.recaps().map(({ class: c }) => [c.id, classTitle(c)] as const),
    );
    return [
      { value: null, key: 'recaps.allClasses' },
      ...[...names].map(([value, label]) => ({ value, label })),
    ];
  });
  protected readonly anyMissed = computed(() => this.store.recaps().some((r) => r.missed));
  protected readonly shown = computed(() => {
    const id = this.classId();
    return this.store
      .recaps()
      .filter((r) => (id === null || r.class.id === id) && (!this.onlyMissed() || r.missed));
  });

  protected pickClass(id: number | null): void {
    this.classId.set(id);
    this.writeAddress();
  }

  protected toggleMissed(): void {
    this.onlyMissed.update((on) => !on);
    this.writeAddress();
  }

  /** So the way back from a video finds the list as it was. */
  private writeAddress(): void {
    void this.router.navigate([], {
      queryParams: { of: this.classId(), missed: this.onlyMissed() ? 1 : null },
      replaceUrl: true,
    });
  }

  protected isFresh(id: number): boolean {
    return this.freshIds().has(id);
  }
}
