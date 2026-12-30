import { Component, computed, inject, signal } from '@angular/core';
import {
  applyEach,
  disabled,
  form,
  hidden,
  max,
  maxLength,
  min,
  required,
} from '@angular/forms/signals';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { LanguageService } from '../../../../core/language.service';
import { SetupApiService } from '../../../../core/setup-api.service';
import { SessionService } from '../../../../core/session.service';
import {
  ClassSummary,
  PRICE_UNITS,
  PriceUnit,
  Term,
  TermPrices,
} from '../../../../core/school.model';
import { askFirst } from '../../../../shared/confirm-dialog/ask-first.utils';
import {
  DialogService,
  holdDialogWhile,
  injectDialogData,
  injectDialogRef,
} from '../../../../shared/dialog.service';
import { FORM } from '../../../../shared/form.imports';
import { sendForm } from '../../../../shared/forms/form-errors.utils';
import { formatMoney } from '../../../../shared/money.utils';
import { keyedOptions } from '../../../../shared/forms/select/select.utils';
import { UnitPrices, byUnit, byUnitErrors, isSet } from './term-prices.utils';
import { className, weeklyStart } from '../../../../shared/labels.utils';

interface BundleRow {
  name: string;
  classes: number;
  prices: UnitPrices;
}

interface PricesModel {
  /** The term's price for each unit; empty = not offered. */
  options: UnitPrices;
  /** What two partners pay together; empty = the price each. */
  couples: UnitPrices;
  price_unit: PriceUnit;
  /** Prices for several weekly classes together, per unit (empty = none for it). */
  bundles: BundleRow[];
  /** What coming to a single class costs without being enrolled; empty = no price for it. */
  visit: number | null;
  classes: {
    dance_class_id: number;
    prices: UnitPrices;
    couples: UnitPrices;
    visit: number | null;
  }[];
}

/**
 * A term's prices in a dialog: what one weekly class costs for each way of
 * paying it offers (the term, a quarter, month, week or class date; for
 * example 50 a month or 140 a quarter, cheaper at once), the one new
 * enrolments get, what two partners pay together, bundles (a price for 2 or 3 weekly classes together, per
 * way of paying), and a price per option for each class that costs
 * something else (empty = the term's). Also what someone who isn't enrolled
 * pays to come to a single class. Closes with the saved prices.
 */
@Component({
  selector: 'app-term-prices',
  host: { class: 'flex flex-col gap-6' },
  imports: [FORM, HlmButton, HlmDialogImports, NgIcon, TranslatePipe],
  templateUrl: './term-prices.component.html',
  styleUrl: './term-prices.component.scss',
})
export class TermPricesComponent {
  protected readonly data = injectDialogData<{ prices: TermPrices }>();
  protected readonly ref = injectDialogRef<TermPrices>();
  protected readonly held = holdDialogWhile(() => this.form().submitting());
  private readonly api = inject(SetupApiService);
  private readonly dialogs = inject(DialogService);
  private readonly translate = inject(TranslateService);
  private readonly language = inject(LanguageService);
  private readonly session = inject(SessionService);
  protected readonly error = signal('');
  protected readonly units = PRICE_UNITS;

  protected readonly classes: ClassSummary[] = this.data.prices.classes.map((c) => c.class);
  private readonly model = signal<PricesModel>({
    options: byUnit(this.data.prices.options),
    couples: byUnit(this.data.prices.options, 'couple_price'),
    price_unit: this.data.prices.term.price_unit,
    bundles: (this.data.prices.bundles ?? []).map((b) => ({
      name: b.name,
      classes: b.classes,
      prices: byUnit(b.prices),
    })),
    visit: this.data.prices.visit_price,
    classes: this.data.prices.classes.map((c) => ({
      dance_class_id: c.class.id,
      prices: byUnit(c.prices),
      couples: byUnit(c.prices, 'couple_price'),
      visit: c.visit_price,
    })),
  });
  protected readonly form = form(
    this.model,
    (p) => {
      for (const u of PRICE_UNITS) {
        min(p.options[u], 0);
        min(p.couples[u], 0);
      }
      min(p.visit, 0);
      applyEach(p.classes, (c) => {
        min(c.visit, 0);
        for (const u of PRICE_UNITS) {
          min(c.prices[u], 0);
          min(c.couples[u], 0);
          // Two partners pay the term's price together, unless the class has its own.
          disabled(c.couples[u], ({ valueOf }) => !isSet(valueOf(c.prices[u])));
        }
      });
      applyEach(p.bundles, (b) => {
        // Off screen, and not saved, while the term has no price a bundle can go with.
        hidden(b, () => !this.bundled().length);
        required(b.name);
        maxLength(b.name, 60);
        required(b.classes);
        min(b.classes, 1);
        max(b.classes, 7);
        for (const u of PRICE_UNITS) min(b.prices[u], 0);
      });
    },
    {
      submission: {
        action: (f) =>
          sendForm(f, this.error, this.translate, async () => {
            const { options, couples, visit, classes, bundles } = this.model();
            const offered = this.offered();
            const body = {
              options: offered.map((u) => ({
                price_unit: u,
                price: options[u] as number,
                couple_price: couples[u] ?? null,
              })),
              price_unit: this.default(),
              visit_price: visit,
              // Plain rows: the form tags each row for tracking.
              classes: classes.map((c) => ({
                dance_class_id: c.dance_class_id,
                visit_price: c.visit,
                prices: offered.map((u) => ({
                  price_unit: u,
                  price: c.prices[u] ?? null,
                  couple_price: isSet(c.prices[u]) ? (c.couples[u] ?? null) : null,
                })),
              })),
              bundles: (this.bundled().length ? bundles : []).map((b) => ({
                name: b.name.trim(),
                classes: Number(b.classes),
                prices: this.bundled().map((u) => ({ price_unit: u, price: b.prices[u] ?? null })),
              })),
            };
            // Asks before students are moved from a price that is no longer offered.
            const saved = await askFirst(
              this.dialogs,
              { title: 'setup.term.pricesMovedTitle', confirm: 'common.save' },
              (yes) =>
                this.api
                  .saveTermPrices(this.data.prices.term.id, yes ? { ...body, confirm: true } : body)
                  .catch((err: unknown) => Promise.reject(byUnitErrors(err, offered))),
            );
            if (saved) this.ref.close(saved);
          }),
      },
    },
  );

  /** The units the term has a price for, in their usual order. */
  protected readonly offered = computed(() =>
    PRICE_UNITS.filter((u) => isSet(this.model().options[u])),
  );

  /** The ones a bundle can have a price for: not each class date, since it is for so many a week. */
  protected readonly bundled = computed(() => this.offered().filter((u) => u !== 'class'));

  protected readonly partnered = this.classes.some((c) => c.discipline.partnered);
  /** A class with its own price can have its own price for two; the rest use the term's. */
  protected hasCouplePrice(c: ClassSummary, i: number, u: PriceUnit): boolean {
    return c.discipline.partnered && isSet(this.model().classes[i].prices[u]);
  }

  /** The option new enrolments get: the one picked if offered, else the first. */
  protected readonly default = computed(() => {
    const offered = this.offered();
    const picked = this.model().price_unit;
    return offered.includes(picked) ? picked : (offered[0] ?? null);
  });
  protected readonly defaultOptions = computed(() =>
    keyedOptions(this.offered(), 'setup.term.units.'),
  );

  /** A new bundle for one class more than the biggest so far. */
  protected addBundle(): void {
    this.model.update((m) => {
      const classes = Math.min(7, Math.max(1, ...m.bundles.map((b) => Number(b.classes) || 0)) + 1);
      return { ...m, bundles: [...m.bundles, { name: '', classes, prices: byUnit([]) }] };
    });
  }

  protected removeBundle(index: number): void {
    this.model.update((m) => ({ ...m, bundles: m.bundles.filter((_, i) => i !== index) }));
  }

  protected pick(unit: PriceUnit): void {
    this.model.update((m) => ({ ...m, price_unit: unit }));
  }

  /** What a single class costs unless the class says another price. */
  protected visitPlaceholder(i: number): string {
    const { visit, options, classes } = this.model();
    const price =
      visit ?? (isSet(options.class) ? (classes[i].prices.class ?? options.class) : null);
    return isSet(price) ? this.money(price) : '';
  }

  /** The term's price for a unit, as the hint in each empty class box. */
  protected placeholder(u: PriceUnit): string {
    const price = this.model().options[u];
    return isSet(price) ? this.money(price) : '';
  }

  protected label(c: ClassSummary): string {
    return className(c);
  }

  protected when(c: ClassSummary): string {
    return `${weeklyStart(c, this.language.current())} · ${c.room.name}`;
  }

  protected money(v: number): string {
    return formatMoney(v, this.session.school()?.currency ?? 'EUR', this.language.current());
  }
}

/** Loads a term's prices and opens them; resolves with the saved prices, or undefined. */
export async function openTermPrices(
  dialogs: DialogService,
  api: SetupApiService,
  term: Pick<Term, 'id'>,
): Promise<TermPrices | undefined> {
  const prices = await api.termPrices(term.id);
  return dialogs.open<TermPrices>(TermPricesComponent, { prices }, 'lg');
}
