import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { NoticesService } from '../../../core/notices.service';
import { PushService } from '../../../core/push.service';
import { countKey } from '../../../shared/labels.utils';

/**
 * The bell beside the school's name: the way to Notices, with a dot while
 * there are new ones. Crossed out for whoever had notifications on in this
 * browser and lost them by logging out: Notices has the way back.
 */
@Component({
  selector: 'app-notices-bell',
  imports: [RouterLink, RouterLinkActive, NgIcon, TranslatePipe],
  templateUrl: './notices-bell.component.html',
  styleUrl: './notices-bell.component.scss',
})
export class NoticesBellComponent {
  private readonly notices = inject(NoticesService);
  protected readonly push = inject(PushService);
  protected readonly n = computed(() => this.notices.fresh().length);
  protected readonly countKey = countKey;
}
