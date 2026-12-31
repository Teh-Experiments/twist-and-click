import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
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
import { NotifyService } from '../../../../core/notify.service';
import { SetupApiService } from '../../../../core/setup-api.service';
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
import { schoolMoney } from '../../../../shared/money.utils';
import { keyedOptions } from '../../../../shared/forms/select/select.utils';
import { byUnit, byUnitErrors, isSet, pricesInput, pricesModel } from './term-prices.utils';
import { loader } from '../../../../shared/loader.utils';
import { ListSkeletonComponent } from '../../../../shared/ui/list-skeleton/list-skeleton.component';
import { LoadFailedComponent } from '../../../../shared/ui/load-failed/load-failed.component';
import { className, weeklyStart } from '../../../../shared/labels.utils';

type PricedTerm = Pick<Term, 'id' | 'name'>;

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
  imports: [
    FORM,
    HlmButton,
    HlmDialogImports,
    ListSkeletonComponent,
    LoadFailedComponent,
    NgIcon,
    TranslatePipe,
  ],
  templateUrl: './term-prices.component.html',
  styleUrl: './term-prices.component.scss',
})
export class TermPricesComponent {
  private readonly data = injectDialogData<{ term: PricedTerm }>();
  protected readonly term = this.data.term;
  protected readonly ref = injectDialogRef<TermPrices>();
  protected readonly held = holdDialogWhile(() => this.form().submitting());
  private readonly api = inject(SetupApiService);
  private readonly notify = inject(NotifyService);
  private readonly dialogs = inject(DialogService);
  private readonly translate = inject(TranslateService);
  private readonly language = inject(LanguageService);
  protected readonly money = schoolMoney();
  protected readonly error = signal('');
  protected readonly units = PRICE_UNITS;

  protected readonly prices = loader(() => this.api.termPrices(this.term.id));
  protected readonly classes = computed(
    () => this.prices.value()?.classes.map((c) => c.class) ?? [],
  );
  /** Starts as saved, once loaded. */
  private readonly model = linkedSignal(() => pricesModel(this.prices.value()));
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
            const offered = this.offered();
            const body = pricesInput(this.model(), offered, this.bundled(), this.default());
            // Asks before students are moved from a price that is no longer offered.
            const saved = await askFirst(
              this.dialogs,
              { title: 'setup.term.pricesMovedTitle', confirm: 'common.save' },
              (yes) =>
                this.api
                  .saveTermPrices(this.term.id, yes ? { ...body, confirm: true } : body)
                  .catch((err: unknown) => Promise.reject(byUnitErrors(err, offered))),
            );
            if (!saved) return;
            this.notify.success('common.saved');
            this.ref.close(saved);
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

  protected readonly partnered = computed(() => this.classes().some((c) => c.discipline.partnered));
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
    this.form.bundles().markAsDirty();
  }

  protected removeBundle(index: number): void {
    this.model.update((m) => ({ ...m, bundles: m.bundles.filter((_, i) => i !== index) }));
    this.form.bundles().markAsDirty();
  }

  protected pick(unit: PriceUnit): void {
    this.model.update((m) => ({ ...m, price_unit: unit }));
    this.form.price_unit().markAsDirty();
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
}

/** Opens a term's prices; resolves with the saved ones, or undefined. */
export function openTermPrices(
  dialogs: DialogService,
  term: PricedTerm,
): Promise<TermPrices | undefined> {
  return dialogs.open(TermPricesComponent, { term }, 'lg');
}
