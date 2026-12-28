import { Component, inject, input } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { BoardPost } from '../../../../core/models/board.model';
import { NotifyService } from '../../../../core/notify.service';
import { BulletinBoardService } from '../../../../core/bulletin-board.service';
import { actionRunner } from '../../../../shared/action-runner.utils';
import { confirm } from '../../../../shared/confirm-dialog/confirm-dialog.component';
import { DialogService } from '../../../../shared/dialog.service';
import { disciplineTint } from '../../../../shared/discipline-colour.utils';
import { UI } from '../../../../shared/ui.imports';
import { PostDetailsComponent } from '../post-details/post-details.component';

/** Someone else's post, with the button to say they are interested, or how that is going. */
@Component({
  selector: 'app-post-card',
  imports: [UI, PostDetailsComponent],
  host: { class: 'block' },
  templateUrl: './post-card.component.html',
  styleUrl: './post-card.component.scss',
})
export class PostCardComponent {
  private readonly board = inject(BulletinBoardService);
  private readonly dialogs = inject(DialogService);
  private readonly notify = inject(NotifyService);
  private readonly translate = inject(TranslateService);

  readonly post = input.required<BoardPost>();

  private readonly action = actionRunner();
  protected readonly busy = this.action.busy;
  protected readonly tint = disciplineTint;

  /** Asks first: whoever posted gets their full name. */
  protected async interested(): Promise<void> {
    const post = this.post();
    const { name } = post;
    const sure = await confirm(this.dialogs, {
      title: this.translate.instant('board.interestedTitle', { name }),
      message: this.translate.instant('board.interestedConfirm', { name }),
      confirm: 'board.interestedYes',
    });
    if (sure && (await this.action.run(() => this.board.interested(post))))
      this.notify.success('board.told', { name });
  }

  protected async takeBack(): Promise<void> {
    await this.action.run(() => this.board.notInterested(this.post()), 'board.takenBack');
  }
}
