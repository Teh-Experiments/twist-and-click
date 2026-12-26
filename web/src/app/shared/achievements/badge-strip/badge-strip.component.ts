import { Component, OnInit, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { StudentBadgesService } from '../../../core/student-badges.service';
import { countKey } from '../../labels.utils';
import { BadgeComponent } from '../badge/badge.component';
import { earnedMedals } from '../badge.utils';
import { CelebrationComponent } from '../celebration/celebration.component';

/**
 * On the student's home: what is new, and a line that leads to their
 * progress with the weeks in a row and their latest badges. Nothing is
 * shown until there is something to show.
 */
@Component({
  selector: 'app-badge-strip',
  imports: [RouterLink, NgIcon, TranslatePipe, BadgeComponent, CelebrationComponent],
  host: { class: 'block empty:hidden' },
  templateUrl: './badge-strip.component.html',
  styleUrl: './badge-strip.component.scss',
})
export class BadgeStripComponent implements OnInit {
  protected readonly badges = inject(StudentBadgesService);

  protected readonly view = computed(() => {
    const board = this.badges.board();
    if (!board || (board.total === 0 && board.run.current === 0)) return null;
    return {
      run: board.run.current,
      runKey: countKey('badges.run', board.run.current),
      paused: board.run.paused,
      total: board.total,
      totalKey: countKey('badges.total', board.total),
      latest: earnedMedals(board).slice(0, 3),
    };
  });

  ngOnInit(): void {
    void this.badges.load();
  }
}
