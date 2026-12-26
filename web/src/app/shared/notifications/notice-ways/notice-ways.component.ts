import { Component, computed, inject, input } from '@angular/core';
import { NoticeGroup } from '../../../core/models/push.model';
import { PushService } from '../../../core/push.service';
import { actionRunner } from '../../action-runner.utils';
import { SelectComponent, SelectOption } from '../../forms/select/select.component';
import { UI } from '../../ui.imports';

const WAYS = {
  push: { push: true, email: false },
  email: { push: false, email: true },
  both: { push: true, email: true },
  off: { push: false, email: false },
};
type Way = keyof typeof WAYS;

/**
 * How someone wants one kind of news: a notification, an email or both, and
 * for some kinds not at all. Saved at once. A school that doesn't use
 * notifications only offers the email. Without a hint of its own, it says when
 * they chose notifications and have no device with them on.
 */
@Component({
  selector: 'app-notice-ways',
  imports: [UI, SelectComponent],
  host: { class: 'block' },
  templateUrl: './notice-ways.component.html',
  styleUrl: './notice-ways.component.scss',
})
export class NoticeWaysComponent {
  private readonly push = inject(PushService);
  readonly group = input.required<NoticeGroup>();
  /** What the choice is called: a translation key. */
  readonly label = input.required<string>();
  /** What news it is: another key. */
  readonly hint = input<string>();

  protected readonly id = computed(() => `ways-${this.group()}`);
  private readonly choice = computed(() =>
    this.push.status()?.choices.find((c) => c.group === this.group()),
  );
  private readonly phones = computed(() => this.push.status()?.enabled !== false);
  protected readonly options = computed<SelectOption<Way>[]>(() => {
    const ways: Way[] = this.phones() ? ['push', 'email', 'both'] : ['email'];
    if (this.choice()?.can_be_off) ways.push('off');
    return ways.map((way) => ({ value: way, key: `push.ways.${way}` }));
  });
  protected readonly way = computed<Way>(() => {
    const now = this.choice();
    if (now && !now.push && !now.email) return 'off';
    if (!now?.push || !this.phones()) return 'email';
    return now.email ? 'both' : 'push';
  });
  protected readonly nowhere = computed(
    () => !this.hint() && WAYS[this.way()].push && !this.push.status()?.devices.length,
  );
  private readonly action = actionRunner();
  protected readonly busy = this.action.busy;

  protected async choose(way: Way | null): Promise<void> {
    if (!way || way === this.way()) return;
    // Without notifications at the school everything goes by email, and theirs
    // are waiting for them if it turns them on.
    const ways = way === 'email' && !this.phones() ? WAYS.push : WAYS[way];
    await this.action.run(() => this.push.choose(this.group(), ways), 'common.saved');
  }
}
