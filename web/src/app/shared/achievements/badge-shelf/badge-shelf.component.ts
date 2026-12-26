import { Component, OnInit, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { LanguageService } from '../../../core/language.service';
import { StudentBadgesService } from '../../../core/student-badges.service';
import { formatDate } from '../../dates.utils';
import { countKey } from '../../labels.utils';
import { BadgeComponent } from '../badge/badge.component';
import { shelf } from '../badge.utils';
import { SavedSwitchComponent } from '../../forms/saved-switch/saved-switch.component';

/**
 * On the student's profile: the badges they chose to show first (or their
 * latest), how many they have and since when they dance, and their own
 * switch to not see achievements at all. Nothing when the school has them off.
 */
@Component({
  selector: 'app-badge-shelf',
  imports: [RouterLink, TranslatePipe, HlmCardImports, SavedSwitchComponent, BadgeComponent],
  host: { class: 'block empty:hidden' },
  templateUrl: './badge-shelf.component.html',
  styleUrl: './badge-shelf.component.scss',
})
export class BadgeShelfComponent implements OnInit {
  protected readonly badges = inject(StudentBadgesService);
  private readonly language = inject(LanguageService);

  protected readonly view = computed(() => {
    const board = this.badges.board();
    if (!board) return null;
    return {
      medals: shelf(board),
      total: board.total,
      totalKey: countKey('badges.total', board.total),
      since: board.since
        ? formatDate(board.since, this.language.current(), { month: 'long', year: 'numeric' })
        : null,
    };
  });

  protected readonly show = (on: boolean) => this.badges.setHidden(!on);

  ngOnInit(): void {
    void this.badges.load();
  }
}
