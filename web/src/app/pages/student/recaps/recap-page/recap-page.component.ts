import { Component, computed, inject, input } from '@angular/core';
import { LanguageService } from '../../../../core/language.service';
import { RecapsService } from '../../../../core/recaps.service';
import { formatDate } from '../../../../shared/dates.utils';
import { loader } from '../../../../shared/loader.utils';
import { RecapPlayerComponent } from '../../../../shared/recaps/recap-player/recap-player.component';
import { UI } from '../../../../shared/ui.imports';

/** One recap for a student: the video, the notes, who added them and until when the video can be watched. */
@Component({
  selector: 'app-recap-page',
  imports: [UI, RecapPlayerComponent],
  templateUrl: './recap-page.component.html',
  styleUrl: './recap-page.component.scss',
})
export class RecapPageComponent {
  private readonly language = inject(LanguageService);
  protected readonly store = inject(RecapsService);

  /** From the route. */
  readonly id = input.required<string>();

  protected readonly opening = loader(
    () => true,
    () => this.store.refresh(),
  );

  protected readonly recap = computed(
    () => this.store.recaps().find((r) => r.id === Number(this.id())) ?? null,
  );
  protected readonly date = computed(() => {
    const r = this.recap();
    if (!r) return '';
    const day = formatDate(r.date, this.language.current(), {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
    return `${day} · ${r.start}`;
  });
  protected readonly lastDay = computed(() => {
    const day = this.recap()?.last_day;
    return day ? formatDate(day, this.language.current(), { day: 'numeric', month: 'long' }) : '';
  });
}
