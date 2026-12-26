import { Component, TemplateRef, computed, contentChild, inject, input } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { NotifyService } from '../../core/notify.service';
import { confirm } from '../confirm-dialog/confirm-dialog.component';
import { DialogService } from '../dialog.service';
import { FORM_REMOVE, FormDialogField, openForm } from '../form-dialog/form-dialog.component';
import { UI } from '../ui.imports';
import { loader } from '../loader.utils';

/** How a list deletes a record. */
type RecordRemoval<T> =
  | {
      /** Translation key of the question. */
      deleteConfirm: string;
      /** Resolves with false when the person stops at another question. */
      remove: (id: number) => Promise<unknown>;
      removeForm?: undefined;
    }
  /** Asks and deletes in a dialog of its own, and says so; resolves with whether it did. */
  | { removeForm: (row: T) => Promise<boolean>; remove?: undefined };

export type RecordListConfig<T extends { id: number }> = RecordRemoval<T> & {
  /** Translation keys */
  help: string;
  empty: string;
  addTitle: string;
  editTitle: string;
  /** The record's name, for the button that opens it. */
  name: (row: T) => string;
  /** The form's fields; empty with a form of its own (see `form`). */
  fields: FormDialogField[];
  /** Opens a form of its own instead: resolves like openForm, with FORM_REMOVE to delete. */
  form?: (row: T | undefined, save: (value: Partial<T>) => Promise<unknown>) => Promise<unknown>;
  defaults?: Partial<T>;
  load: () => Promise<T[]>;
  create: (value: Partial<T>) => Promise<unknown>;
  /** Resolves with false when the person stops at a question. */
  update: (id: number, value: Partial<T>) => Promise<unknown>;
  /** Called after any change, e.g. to refresh other screens. */
  changed?: () => void;
  /** Order of the cards; the API's order when left out. */
  sort?: (rows: T[]) => T[];
  /** Cards that go in a folded list under the rest, such as past terms. */
  folded?: (row: T) => boolean;
  /** Translation key of the folded list's title, given {{n}}. */
  foldedLabel?: string;
};

/** What a card template receives. */
export interface RecordCardContext<T> {
  $implicit: T;
}

/**
 * Simple records (rooms, terms, holidays) as cards. A card opens its record to
 * edit, and deleting is a button in that form. A <ng-template #card let-row>
 * inside the element draws each card. Content without the template (such as
 * notices) goes above the cards. `layout` "grid" puts cards side by side.
 */
@Component({
  selector: 'app-record-list',
  imports: [UI, NgTemplateOutlet],
  templateUrl: './record-list.component.html',
  styleUrl: './record-list.component.scss',
})
export class RecordListComponent<T extends { id: number }> {
  readonly config = input.required<RecordListConfig<T>>();
  readonly layout = input<'list' | 'grid'>('list');
  protected readonly card = contentChild.required<TemplateRef<RecordCardContext<T>>>('card');
  private readonly dialogs = inject(DialogService);
  private readonly notify = inject(NotifyService);

  readonly records = loader(
    () => true,
    () => this.config().load(),
  );
  protected readonly rows = computed(() => this.records.value() ?? []);

  private readonly sorted = computed(() => {
    const sort = this.config().sort;
    return sort ? sort(this.rows()) : this.rows();
  });
  protected readonly shown = computed(() => {
    const folded = this.config().folded;
    return folded ? this.sorted().filter((r) => !folded(r)) : this.sorted();
  });
  protected readonly hidden = computed(() => {
    const folded = this.config().folded;
    return folded ? this.sorted().filter(folded) : [];
  });

  async add(): Promise<void> {
    const c = this.config();
    const save = (v: Partial<T>) => c.create(v);
    const saved = c.form
      ? await c.form(undefined, save)
      : await openForm(this.dialogs, {
          title: c.addTitle,
          fields: c.fields,
          value: c.defaults,
          save,
        });
    if (saved) await this.afterChange();
  }

  async edit(row: T): Promise<void> {
    const c = this.config();
    const save = (v: Partial<T>) => c.update(row.id, v);
    const saved = c.form
      ? await c.form(row, save)
      : await openForm(this.dialogs, {
          title: c.editTitle,
          fields: c.fields,
          value: row,
          save,
          removeLabel: 'common.delete',
          onlyChanged: true,
        });
    if (saved === FORM_REMOVE) await this.remove(row);
    else if (saved) await this.afterChange();
  }

  async remove(row: T): Promise<void> {
    const c = this.config();
    if (c.removeForm) {
      if (await c.removeForm(row)) await this.afterChange();
      return;
    }
    if (!(await confirm(this.dialogs, { title: c.deleteConfirm, tone: 'danger' }))) return;
    try {
      if ((await c.remove(row.id)) === false) return;
      this.notify.success('common.deleted');
      await this.afterChange();
    } catch (err) {
      this.notify.error(err);
    }
  }

  private async afterChange(): Promise<void> {
    this.config().changed?.();
    await this.records.reload();
  }
}
