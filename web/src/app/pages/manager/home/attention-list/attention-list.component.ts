import { Component, computed, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { UI } from '../../../../shared/ui.imports';
import { AttentionItem } from '../manager-home.service';

/** Rows shown before "Show more", so today's classes are never far down a phone. */
export const ATTENTION_ROWS = 5;

/**
 * "Needs attention" on the manager's Today, most urgent first: classes short
 * of a role or with late notices, invitations, email.
 * The first five, and the rest behind a button.
 */
@Component({
  selector: 'app-attention-list',
  imports: [UI, RouterLink],
  templateUrl: './attention-list.component.html',
  styleUrl: './attention-list.component.scss',
})
export class AttentionListComponent {
  readonly items = input.required<AttentionItem[]>();

  protected readonly all = signal(false);
  protected readonly shown = computed(() =>
    this.all() ? this.items() : this.items().slice(0, ATTENTION_ROWS),
  );
  /** How many the button shows or hides. */
  protected readonly hidden = computed(() => Math.max(0, this.items().length - ATTENTION_ROWS));
}
