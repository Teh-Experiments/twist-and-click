import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { LanguageService } from '../../core/language.service';
import { Notice } from '../../core/models/notice.model';
import { NoticeGroup } from '../../core/models/push.model';
import { NoticesService } from '../../core/notices.service';
import { SchoolClockService } from '../../core/school-clock.service';
import { formatInstant } from '../../shared/dates.utils';
import { loader } from '../../shared/loader.utils';
import { UI } from '../../shared/ui.imports';
import { PushLapsedComponent } from './push-lapsed/push-lapsed.component';

const ICONS: Record<NoticeGroup, string> = {
  classes: 'iconoirCalendar',
  spots: 'iconoirFlash',
  partner: 'iconoirGroup',
  events: 'iconoirThreeStars',
  reminders: 'iconoirClock',
  teachers: 'iconoirUserXmark',
};

/**
 * Notices, for everyone: what they were told in the last month, by
 * notification or email, with the whole text and what the school wrote.
 * Opening it takes the dot off the bell.
 */
@Component({
  selector: 'app-notices-page',
  imports: [UI, RouterLink, PushLapsedComponent],
  templateUrl: './notices.component.html',
  styleUrl: './notices.component.scss',
})
export class NoticesComponent {
  private readonly router = inject(Router);
  private readonly language = inject(LanguageService);
  private readonly clock = inject(SchoolClockService);
  protected readonly store = inject(NoticesService);

  /** New when the page opened: their mark stays while it is open. */
  private readonly wereFresh = signal<ReadonlySet<number>>(new Set());
  private readonly fresh = computed(
    () => new Set([...this.wereFresh(), ...this.store.fresh().map((n) => n.id)]),
  );

  protected readonly opening = loader(
    () => true,
    async () => {
      await this.store.refresh();
      this.wereFresh.set(new Set(this.store.fresh().map((n) => n.id)));
      if (this.store.fresh().length) await this.store.markSeen();
    },
  );

  protected readonly items = computed(() => {
    const [lang, zone, fresh] = [this.language.current(), this.clock.timezone(), this.fresh()];
    return this.store.notices().map((n) => ({
      ...n,
      icon: ICONS[n.group],
      when: formatInstant(n.at, lang, zone),
      fresh: fresh.has(n.id),
      page: this.pageOf(n),
    }));
  });

  /** As an address, since it can end in "?session=5". */
  private pageOf({ path }: Notice) {
    return this.router.parseUrl(`/${path}`);
  }
}
