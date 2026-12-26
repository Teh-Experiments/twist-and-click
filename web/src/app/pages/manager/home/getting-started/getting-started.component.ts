import { Component, computed, effect, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DashboardSetup } from '../../../../core/school.model';
import { countKey } from '../../../../shared/labels.utils';
import { storeFlag, storedFlag } from '../../../../shared/stored-flag.utils';
import { UI } from '../../../../shared/ui.imports';
import { SETUP_STEPS, STEPS, setupState } from './setup-steps.utils';

/** On this device: the steps were seen while some were left, and the ready line was closed. */
const STARTED = 'tc.setup.started';
const CLOSED = 'tc.setup.ready-closed';

/**
 * The manager's "Getting started" box on Today: the first steps with a tick
 * for each one the school has done, read from the school itself, and a link
 * to where each is done. The example school step only shows when it was
 * loaded. Steps already done fold into one line so the list stays short.
 *
 * Once every step the school needs is done it says that the school is ready,
 * in one line that opens the steps (the optional ones left, and what was
 * done) and can be closed for good on this device. A school that was set up
 * long ago, with nothing left, shows nothing.
 */
@Component({
  selector: 'app-getting-started',
  imports: [UI, RouterLink],
  templateUrl: './getting-started.component.html',
  styleUrl: './getting-started.component.scss',
})
export class GettingStartedComponent {
  readonly setup = input.required<DashboardSetup>();

  protected readonly steps = computed(() =>
    SETUP_STEPS.filter((key) => this.setup()[key] !== null && this.setup()[key] !== undefined).map(
      (key) => ({ key, done: !!this.setup()[key], ...STEPS[key] }),
    ),
  );
  protected readonly done = computed(() => this.steps().filter((s) => s.done).length);
  protected readonly showDone = signal(false);
  protected readonly shown = computed(() =>
    this.showDone() ? this.steps() : this.steps().filter((s) => !s.done),
  );
  protected readonly left = computed(() => this.steps().length - this.done());

  protected readonly ready = computed(() => setupState(this.setup()) === 'ready');
  /** Ready, with the steps shown. */
  protected readonly open = signal(false);
  private readonly started = storedFlag(STARTED);
  private readonly closed = signal(storedFlag(CLOSED));
  /** Someone who saw the steps to do is told that they are done. */
  protected readonly visible = computed(
    () => !this.ready() || (!this.closed() && (this.left() > 0 || this.started)),
  );
  protected readonly countKey = countKey;

  constructor() {
    effect(() => {
      if (!this.ready()) storeFlag(STARTED, true);
    });
  }

  protected close(): void {
    storeFlag(CLOSED, true);
    this.closed.set(true);
  }

  protected readonly percent = computed(() =>
    Math.round((this.done() / Math.max(this.steps().length, 1)) * 100),
  );
}
