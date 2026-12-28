import { Component, computed, inject, signal } from '@angular/core';
import { HlmAccordionImports } from '@spartan-ng/helm/accordion';
import { BoardKind } from '../../../core/models/board.model';
import { BulletinBoardService } from '../../../core/bulletin-board.service';
import { DialogService } from '../../../shared/dialog.service';
import { FORM } from '../../../shared/form.imports';
import { ChipsComponent } from '../../../shared/forms/chips/chips.component';
import { SelectOption } from '../../../shared/forms/select/select.component';
import { loader } from '../../../shared/loader.utils';
import { disciplineTint } from '../../../shared/discipline-colour.utils';
import { UI } from '../../../shared/ui.imports';
import { stylesOf } from './board.utils';
import { OwnPostComponent } from './own-post/own-post.component';
import { PostCardComponent } from './post-card/post-card.component';
import { PostDialogComponent } from './post-dialog/post-dialog.component';

const KINDS: readonly { kind: BoardKind; title: string }[] = [
  { kind: 'class', title: 'board.classPosts' },
  { kind: 'practice', title: 'board.practicePosts' },
];

/**
 * The bulletin board: who said yes to the student and how to write to them,
 * their own posts with who is interested, then the others' by what they look for.
 */
@Component({
  selector: 'app-student-board-page',
  imports: [UI, FORM, ChipsComponent, HlmAccordionImports, OwnPostComponent, PostCardComponent],
  templateUrl: './student-board.component.html',
  styleUrl: './student-board.component.scss',
})
export class StudentBoardComponent {
  private readonly dialogs = inject(DialogService);
  protected readonly store = inject(BulletinBoardService);

  protected readonly opening = loader(
    () => this.store.enabled(),
    async (enabled) => {
      if (enabled) await this.store.refresh();
    },
  );

  /** Only posts of this style; null for all. */
  protected readonly style = signal<number | null>(null);
  protected readonly styles = computed(() => stylesOf(this.store.posts()));
  protected readonly styleOptions = computed<SelectOption<number | null>[]>(() => [
    { value: null, key: 'board.allStyles' },
    ...this.styles().map((s) => ({ value: s.id, label: s.name, tint: disciplineTint(s) })),
  ]);
  /** Only posts of this kind; empty for both. */
  protected readonly kind = signal<BoardKind[]>([]);
  protected readonly bothKinds = computed(
    () => new Set(this.store.posts().map((p) => p.kind)).size > 1,
  );
  protected readonly kindOptions = KINDS.map(({ kind, title }) => ({ value: kind, key: title }));
  protected readonly groups = computed(() => {
    // The last post of the style or kind may have gone since it was chosen.
    const style = this.styles().find((s) => s.id === this.style())?.id;
    const [kind] = this.bothKinds() ? this.kind() : [];
    return KINDS.filter((k) => !kind || k.kind === kind)
      .map((k) => ({
        ...k,
        posts: this.store
          .posts()
          .filter((p) => p.kind === k.kind && (!style || p.discipline.id === style)),
      }))
      .filter((k) => k.posts.length);
  });

  protected async add(): Promise<void> {
    await this.dialogs.open(PostDialogComponent, {});
  }
}
