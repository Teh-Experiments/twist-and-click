import { Component, TemplateRef, contentChild, input, output } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { UI } from '../ui.imports';
import { Loader } from '../loader.utils';

/** What a card template receives. */
export interface RecordCardContext<T> {
  $implicit: T;
}

/**
 * Draws the records of a tab of Setup (rooms, terms, holidays) as cards, with
 * the button that adds one. A <ng-template #card let-row> inside the element
 * draws each card, and the whole card opens its record. Content without the
 * template (such as notices) goes above the cards. What the buttons do is up
 * to the tab.
 */
@Component({
  selector: 'app-record-list',
  imports: [UI, NgTemplateOutlet],
  templateUrl: './record-list.component.html',
  styleUrl: './record-list.component.scss',
})
export class RecordListComponent<T extends { id: number; name: string }> {
  /** What the tab loads, for the skeleton and "try again". */
  readonly records = input.required<Loader<unknown>>();
  readonly rows = input.required<T[]>();
  /** The ones in a folded list under the rest, such as past terms, and its title, given {{n}}. */
  readonly folded = input<T[]>([]);
  readonly foldedLabel = input('');
  /** Translation keys: what these are for, the button that adds one, and what to say without any. */
  readonly help = input.required<string>();
  readonly addLabel = input.required<string>();
  readonly empty = input.required<string>();
  /** "grid" puts the cards side by side. */
  readonly layout = input<'list' | 'grid'>('list');
  readonly add = output<void>();
  readonly open = output<T>();
  protected readonly card = contentChild.required<TemplateRef<RecordCardContext<T>>>('card');
}
