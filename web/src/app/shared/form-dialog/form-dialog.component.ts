import { Component, inject, signal } from '@angular/core';
import { FieldTree, SchemaPath, form, maxLength, required, validate } from '@angular/forms/signals';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { changesOf } from '../changes.utils';
import { confirm } from '../confirm-dialog/confirm-dialog.component';
import { sendForm } from '../forms/form-errors.utils';
import {
  DialogService,
  holdDialogWhile,
  injectDialogData,
  injectDialogRef,
} from '../dialog.service';
import { FORM } from '../form.imports';
import { LetterCountComponent } from '../forms/letter-count/letter-count.component';
import { longText } from '../forms/long-text.validators';
import { ColourPickerComponent } from '../forms/colour-picker/colour-picker.component';
import { SelectOption } from '../forms/select/select.component';
import { Tone } from '../ui/tone.utils';

/** One field of the form dialog (named so it does not clash with Angular's FormField). */
export interface FormDialogField {
  key: string;
  /** Translation key */
  label: string;
  type:
    | 'text'
    | 'textarea'
    | 'number'
    | 'price'
    | 'date'
    | 'time'
    | 'select'
    | 'checkbox'
    | 'email'
    | 'tel'
    | 'colour'
    | 'password';
  required?: boolean;
  /** For a text or a textarea: the most letters it takes. A textarea takes more and says so, a text stops there. */
  maxLength?: number;
  /** For a textarea: how many lines show, 3 unless said. */
  rows?: number;
  /** For a select. The label is a translation key or plain text; an icon or tone draws before it. */
  options?: FormDialogOption[];
  hint?: string;
  /** For a date: the key of another one it can't be before. */
  notBefore?: string;
  /** For a colour: the automatic colour it stands for when none is chosen. */
  auto?: string | null;
}

export interface FormDialogOption {
  value: unknown;
  label: string;
  icon?: string;
  tone?: Tone;
}

export interface FormDialogData<T, R = unknown> {
  title: string;
  /** What to know first, under the title. */
  intro?: string;
  fields: FormDialogField[];
  value?: Partial<NoInfer<T>>;
  /** Saves the form. A thrown HTTP error is shown in the dialog, which stays open. */
  save: (value: T) => Promise<R>;
  /** To edit a record: save() gets only the fields changed, so nothing someone else saved meanwhile is undone. */
  onlyChanged?: boolean;
  /** The submit button's label, when it does more than save (e.g. sends emails). */
  submitLabel?: string;
  /** The button that closes the dialog without saving, when "Cancel" could be read as the action itself. */
  cancelLabel?: string;
  /** Colours the submit button for an action that removes or cancels something. */
  danger?: boolean;
  /** Shows a delete button (this label) that closes the dialog with FORM_REMOVE. */
  removeLabel?: string;
  /** Asked before that button closes it, over the form, so that a "no" goes back to what was typed. */
  confirmRemove?: { title: string; message: string };
  /** Only its own buttons close it: for a long text that a stray tap must not lose. */
  sticky?: boolean;
}

/** What the dialog closes with when its delete button is pressed. */
export const FORM_REMOVE = 'form-remove';

/**
 * What the dialog closes with after saving: what save() returned, or true when
 * that was nothing. It stays open when save() returned false.
 */
export type Saved<R> = R extends false ? never : R extends null | undefined | void ? true : R;

let nextId = 0;

/**
 * A small generic form in a dialog, for the simple records
 * (disciplines, rooms, terms, holidays, students).
 */
@Component({
  selector: 'app-form-dialog',
  // The dialog frame spaces its direct children; this host is its only child.
  host: { class: 'flex flex-col gap-6' },
  imports: [
    FORM,
    ColourPickerComponent,
    LetterCountComponent,
    HlmButton,
    HlmDialogImports,
    TranslatePipe,
  ],
  templateUrl: './form-dialog.component.html',
  styleUrl: './form-dialog.component.scss',
})
export class FormDialogComponent<T> {
  protected readonly data = injectDialogData<FormDialogData<T>>();
  protected readonly ref = injectDialogRef<unknown>();
  protected readonly held = holdDialogWhile(() => this.form().submitting());
  private readonly translate = inject(TranslateService);
  private readonly dialogs = inject(DialogService);
  protected readonly error = signal('');
  private readonly prefix = `fd${nextId++}-`;
  /** Each select's options; labels go through translation (plain text comes out as it is). */
  protected readonly options = new Map<string, SelectOption[]>(
    this.data.fields.map((f) => [
      f.key,
      (f.options ?? []).map(({ label, ...o }) => ({ ...o, key: label })),
    ]),
  );

  private readonly before = this.initial();
  private readonly model = signal(this.before);
  protected readonly form = form(
    this.model,
    (p) => {
      for (const f of this.data.fields) {
        // "No" is an answer: required() alone takes false for an empty field.
        if (f.required) required(p[f.key]!, { when: ({ value }) => value() !== false });
        const limit = f.type === 'textarea' ? longText : maxLength;
        if (f.maxLength) limit(p[f.key] as SchemaPath<string>, f.maxLength);
        const { notBefore } = f;
        if (notBefore)
          validate(p[f.key]!, ({ value, valueOf }) => {
            const first = valueOf(p[notBefore]!);
            return value() && first && value()! < first ? { kind: 'order' } : null;
          });
      }
    },
    { submission: { action: (f) => this.save(f) } },
  );

  /** Each field's starting value: the record's, or empty (unticked for a checkbox). */
  private initial(): Record<string, unknown> {
    const value = (this.data.value ?? {}) as Record<string, unknown>;
    return Object.fromEntries(
      this.data.fields.map((f) => [
        f.key,
        value[f.key] ?? (f.type === 'checkbox' ? false : defaultEmpty(f)),
      ]),
    );
  }

  protected id(field: FormDialogField): string {
    return this.prefix + field.key;
  }

  protected control(key: string): FieldTree<unknown> {
    return this.form[key] as FieldTree<unknown>;
  }

  protected checkbox(key: string): FieldTree<boolean> {
    return this.form[key] as FieldTree<boolean>;
  }

  protected colour(key: string): FieldTree<string | null> {
    return this.form[key] as FieldTree<string | null>;
  }

  protected password(key: string): FieldTree<string> {
    return this.form[key] as FieldTree<string>;
  }

  protected textarea(key: string): FieldTree<string> {
    return this.form[key] as FieldTree<string>;
  }

  protected price(key: string): FieldTree<number | null> {
    return this.form[key] as FieldTree<number | null>;
  }

  /** A text, number, date or time input: a string, or a number or null. */
  protected input(key: string): FieldTree<string | number | null> {
    return this.form[key] as FieldTree<string | number | null>;
  }

  protected async remove(): Promise<void> {
    const { confirmRemove: question } = this.data;
    if (!question || (await confirm(this.dialogs, question))) this.ref.close(FORM_REMOVE);
  }

  private save(f: FieldTree<Record<string, unknown>>) {
    return sendForm(f, this.error, this.translate, async () => {
      const value = this.model();
      const result = await this.data.save(
        (this.data.onlyChanged ? changesOf(value, this.before) : value) as T,
      );
      // False: the person stopped at a question, so the form stays open.
      if (result !== false) this.ref.close(result ?? true);
    });
  }
}

/** Text inputs hold '' when empty; numbers, prices, selects and colours (automatic) null. */
function defaultEmpty(f: FormDialogField): unknown {
  return ['number', 'price', 'select', 'colour'].includes(f.type) ? null : '';
}

/**
 * Opens the dialog; resolves with what save() returned, or undefined if
 * cancelled. With a delete button, also with FORM_REMOVE. Say the type of the
 * form's value on save()'s parameter.
 */
export function openForm<T, R>(
  dialogs: DialogService,
  data: FormDialogData<T, R> & { removeLabel?: undefined },
): Promise<Saved<R> | undefined>;
export function openForm<T, R>(
  dialogs: DialogService,
  data: FormDialogData<T, R>,
): Promise<Saved<R> | typeof FORM_REMOVE | undefined>;
export function openForm<T, R>(
  dialogs: DialogService,
  data: FormDialogData<T, R>,
): Promise<Saved<R> | typeof FORM_REMOVE | undefined> {
  return data.sticky
    ? dialogs.open(FormDialogComponent, data, 'md', true)
    : dialogs.open(FormDialogComponent, data);
}
