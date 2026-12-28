import { Component, computed, inject, input } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { LanguageService } from '../../../../core/language.service';
import { BoardPost } from '../../../../core/models/board.model';
import { UI } from '../../../../shared/ui.imports';
import { looksForKey, postTitle, postWhen } from '../board.utils';

/** What a post on the bulletin board says: the class or style, when, the roles and what for. */
@Component({
  selector: 'app-post-details',
  imports: [UI],
  host: { class: 'block min-w-0' },
  templateUrl: './post-details.component.html',
  styleUrl: './post-details.component.scss',
})
export class PostDetailsComponent {
  private readonly language = inject(LanguageService);
  private readonly translate = inject(TranslateService);

  readonly post = input.required<BoardPost>();

  protected readonly looksFor = computed(() => looksForKey(this.post()));
  private readonly text = (key: string): string => this.translate.instant(key);
  protected readonly title = computed(() => {
    this.language.current();
    return postTitle(this.post(), this.text);
  });
  protected readonly when = computed(() =>
    postWhen(this.post(), this.language.current(), this.text),
  );
}
