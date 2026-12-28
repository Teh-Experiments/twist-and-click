import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LanguageService } from '../../../core/language.service';
import { Recap } from '../../../core/models/recap.model';
import { formatDate } from '../../dates.utils';
import { UI } from '../../ui.imports';
import { formatLength } from '../recap.utils';

/** A recap on a list: a still from the video with its length (or that it is only notes), the class, the date, who added it and the notes. */
@Component({
  selector: 'app-recap-card',
  imports: [UI, RouterLink],
  host: { class: 'block' },
  templateUrl: './recap-card.component.html',
  styleUrl: './recap-card.component.scss',
})
export class RecapCardComponent {
  private readonly language = inject(LanguageService);

  readonly recap = input.required<Recap>();
  /** The recap's page. */
  readonly link = input.required<string>();
  /** Added since the student last looked. */
  readonly fresh = input(false);

  protected readonly date = computed(() =>
    formatDate(this.recap().date, this.language.current(), {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }),
  );
  protected readonly length = computed(() => {
    const seconds = this.recap().duration_seconds;
    return seconds ? formatLength(seconds) : null;
  });
}
