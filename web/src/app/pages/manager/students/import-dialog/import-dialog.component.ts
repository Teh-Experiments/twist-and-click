import { Component, computed, inject, signal } from '@angular/core';
import { form } from '@angular/forms/signals';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { errorMessage } from '../../../../core/notify.service';
import { StudentsApiService } from '../../../../core/students-api.service';
import { ImportResult, ImportRow } from '../../../../core/school.model';
import { decodeCsv, parseCsv } from '../../../../shared/csv.utils';
import { holdDialogWhile, injectDialogRef } from '../../../../shared/dialog.service';
import { FORM } from '../../../../shared/form.imports';
import { SelectOption } from '../../../../shared/forms/select/select.component';
import { countKey } from '../../../../shared/labels.utils';
import { plainText } from '../../../../shared/lists.utils';
import { loader } from '../../../../shared/loader.utils';

type Field = 'name' | 'surname' | 'email' | 'phone';
type Columns = Record<Field, number | null>;

/** Header words that give a column away, in the languages the app speaks, without accents. */
const GUESS: Record<Field, RegExp> = {
  name: /^(name|nom|nombre|full ?name|nombre completo|nom complet|vollstandiger name|alumn[oa]|eleve)$/,
  surname: /^(surname|last ?name|family ?name|apellidos?|nom de famille|nachname|familienname)$/,
  email: /(e-?mail|correo|courriel)/,
  phone: /(phone|telefono|movil|mobile|whatsapp|telefon|handy|portable|^tel\.?$)/,
};
/** Beside one of these, a column called "Name" or "Nom" holds the surname. */
const FIRST_NAME = /^(first ?name|prenom|vorname)$/;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Invitations go out this many at a time, so a long list stays within the hosting's time limit. */
const INVITE_BATCH = 10;
/** The most rows the server takes at once. */
const MAX_ROWS = 500;

/** The emails left out for a reason. */
function skipped(
  result: Pick<ImportResult, 'skipped'> | null | undefined,
  reason: string,
): string[] {
  return (result?.skipped ?? []).filter((s) => s.reason === reason).map((s) => s.email || '—');
}

/**
 * Import students from a spreadsheet saved as CSV: pick the file, say which
 * column is which, check the preview, import. Existing emails are skipped, and
 * the preview says how many beforehand.
 * Closes with true when anyone was created.
 */
@Component({
  selector: 'app-import-dialog',
  // The dialog frame spaces its direct children; this host is its only child.
  host: { class: 'flex flex-col gap-6' },
  imports: [FORM, HlmButton, HlmDialogImports, TranslatePipe],
  templateUrl: './import-dialog.component.html',
  styleUrl: './import-dialog.component.scss',
})
export class ImportDialogComponent {
  protected readonly ref = injectDialogRef<boolean>();
  protected readonly held = holdDialogWhile(() => this.busy());
  private readonly api = inject(StudentsApiService);
  private readonly translate = inject(TranslateService);

  protected readonly fields: Field[] = ['name', 'surname', 'email', 'phone'];
  protected readonly fileName = signal('');
  protected readonly table = signal<string[][]>([]);
  /** The choices: whether the first row holds headers, which column is which, and inviting. */
  private readonly model = signal({
    has_headers: true,
    columns: { name: null, surname: null, email: null, phone: null } as Columns,
    invite: false,
  });
  protected readonly form = form(this.model, {
    submission: { action: async () => void (await this.save()) },
  });
  protected readonly hasHeaders = computed(() => this.model().has_headers);
  private readonly columns = computed(() => this.model().columns);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly result = signal<ImportResult | null>(null);
  protected readonly invited = signal<{ sent: number; failed: number } | null>(null);
  protected readonly progress = signal(0);

  /** Column choices: the header text, or "Column 3". */
  protected readonly headers = computed(() => {
    const first = this.table()[0] ?? [];
    return first.map((h, i) =>
      this.hasHeaders() && h
        ? h
        : this.translate.instant('import.column', { n: i + 1 }) + (h ? ` (${h.slice(0, 20)})` : ''),
    );
  });
  protected readonly columnOptions = computed<SelectOption<number | null>[]>(() => [
    { value: null, key: 'import.none' },
    ...this.headers().map((label, i) => ({ value: i, label })),
  ]);

  protected readonly rows = computed<ImportRow[]>(() => {
    const c = this.columns();
    const at = (r: string[], i: number | null) => (i === null ? '' : (r[i] ?? '').trim());
    return this.table()
      .slice(this.hasHeaders() ? 1 : 0)
      .map((r) => ({
        name: [at(r, c.name), at(r, c.surname)].filter(Boolean).join(' '),
        email: at(r, c.email).toLowerCase(),
        phone: at(r, c.phone) || null,
      }));
  });
  /** The rows worth sending: with a name and something like an email. */
  private readonly complete = computed(() =>
    this.rows().filter((r) => r.name && EMAIL.test(r.email)),
  );
  /** Which of them the server would skip, by its own rules, before importing. */
  protected readonly checked = loader(
    () => this.complete(),
    (rows) =>
      rows.length && rows.length <= MAX_ROWS
        ? this.api.checkImport(rows)
        : Promise.resolve({ skipped: [] }),
  );
  /** How many would be created; all of them if they could not be checked. */
  protected readonly ready = computed(
    () => this.complete().length - (this.checked.value()?.skipped.length ?? 0),
  );
  protected readonly incomplete = computed(
    () =>
      this.rows().length - this.complete().length + skipped(this.checked.value(), 'invalid').length,
  );
  protected readonly preview = computed(() => this.rows().slice(0, 5));
  protected readonly tooMany = computed(() => this.complete().length > MAX_ROWS);

  async pickFile(event: Event): Promise<void> {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    this.error.set('');
    this.fileName.set(file.name);
    const table = parseCsv(decodeCsv(await file.arrayBuffer()));
    if (!table.length) {
      this.table.set([]);
      this.error.set(this.translate.instant('import.empty'));
      return;
    }
    this.table.set(table);
    // A first row with an email in it is data, not headers.
    this.form.has_headers().value.set(!table[0].some((c) => EMAIL.test(c)));
    this.guessColumns();
  }

  /** Ticking or unticking "has headers" guesses the columns again. */
  protected setHeaders(on: boolean): void {
    this.form.has_headers().value.set(on);
    this.guessColumns();
  }

  /** Match headers to fields; without headers, find the email column by its content. */
  private guessColumns(): void {
    const first = this.table()[0] ?? [];
    const found: Columns = {
      name: null,
      surname: null,
      email: null,
      phone: null,
    };
    if (this.hasHeaders()) {
      const headers = first.map(plainText);
      const at = (matches: RegExp) => {
        const i = headers.findIndex((h) => matches.test(h));
        return i >= 0 ? i : null;
      };
      for (const f of this.fields) found[f] = at(GUESS[f]);
      const given = at(FIRST_NAME);
      if (given !== null) {
        found.surname ??= found.name;
        found.name = given;
      }
    } else {
      const email = first.findIndex((c) => EMAIL.test(c));
      found.email = email >= 0 ? email : null;
      found.name = first.findIndex((_, i) => i !== email);
      if (found.name < 0) found.name = null;
    }
    this.form.columns().value.set(found);
  }

  async save(): Promise<void> {
    const rows = this.complete();
    if (!this.ready() || this.tooMany()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const result = await this.api.importStudents(rows, null);
      this.result.set(result);
      if (this.model().invite && result.created.length) await this.sendInvitations(result.created);
    } catch (err) {
      this.error.set(errorMessage(err, this.translate));
    } finally {
      this.busy.set(false);
    }
  }

  private async sendInvitations(ids: number[]): Promise<void> {
    const total = { sent: 0, failed: 0 };
    for (let i = 0; i < ids.length; i += INVITE_BATCH) {
      try {
        const r = await this.api.inviteStudents(ids.slice(i, i + INVITE_BATCH));
        total.sent += r.sent;
        total.failed += r.failed;
      } catch {
        total.failed += Math.min(INVITE_BATCH, ids.length - i);
      }
      this.progress.set(Math.min(ids.length, i + INVITE_BATCH));
    }
    this.invited.set(total);
  }

  /** Who was left out for a reason; the rows never sent, without a name or an email, count too. */
  protected leftOut(result: ImportResult, reason: string): string[] {
    const sent = new Set(this.complete());
    const unsent = reason === 'invalid' ? this.rows().filter((r) => !sent.has(r)) : [];
    return [...skipped(result, reason), ...unsent.map((r) => r.email || r.name || '—')];
  }

  protected readonly skipped = skipped;
  protected readonly countKey = countKey;

  protected close(): void {
    this.ref.close((this.result()?.created.length ?? 0) > 0);
  }
}
