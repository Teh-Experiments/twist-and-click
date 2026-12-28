import { Component, computed, inject, input } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { LanguageService } from '../../../../core/language.service';
import { BoardInterested, BoardPost } from '../../../../core/models/board.model';
import { NotifyService } from '../../../../core/notify.service';
import { BulletinBoardService } from '../../../../core/bulletin-board.service';
import { SessionService } from '../../../../core/session.service';
import { actionRunner } from '../../../../shared/action-runner.utils';
import { confirm } from '../../../../shared/confirm-dialog/confirm-dialog.component';
import { formatDate } from '../../../../shared/dates.utils';
import { DialogService } from '../../../../shared/dialog.service';
import { UI } from '../../../../shared/ui.imports';
import { PostDetailsComponent } from '../post-details/post-details.component';

/** One of the student's own posts: who is interested, waiting for a yes or a no, and the button to take it down. */
@Component({
  selector: 'app-own-post',
  imports: [UI, PostDetailsComponent],
  host: { class: 'block' },
  templateUrl: './own-post.component.html',
  styleUrl: './own-post.component.scss',
})
export class OwnPostComponent {
  private readonly board = inject(BulletinBoardService);
  private readonly dialogs = inject(DialogService);
  private readonly language = inject(LanguageService);
  private readonly notify = inject(NotifyService);
  private readonly session = inject(SessionService);
  private readonly translate = inject(TranslateService);

  readonly post = input.required<BoardPost>();

  private readonly action = actionRunner();
  protected readonly busy = this.action.busy;
  /** The address a yes gives. */
  protected readonly email = computed(() => this.session.user()?.email ?? '');
  protected readonly until = computed(() =>
    formatDate(this.post().until, this.language.current(), { day: 'numeric', month: 'long' }),
  );

  protected async answer({ id, name }: BoardInterested, accept: boolean): Promise<void> {
    if (await this.action.run(() => this.board.answer(id, accept)))
      this.notify.success(accept ? 'board.saidYes' : 'board.saidNo', { name });
  }

  protected async takeDown(): Promise<void> {
    const sure = await confirm(this.dialogs, {
      title: 'board.takeDownTitle',
      message: 'board.takeDownConfirm',
      confirm: 'board.takeDown',
      tone: 'danger',
    });
    if (sure) await this.action.run(() => this.board.takeDown(this.post()), 'board.takenDown');
  }
}
