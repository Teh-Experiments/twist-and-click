import { Directive, inject, model, output } from '@angular/core';
import { FormValueControl, transformedValue } from '@angular/forms/signals';
import { LanguageService } from '../../../core/language.service';
import { SessionService } from '../../../core/session.service';
import { amountText, currencyDecimals, readAmount } from '../../money.utils';

/**
 * A box for a price: <input hlmInput appPriceBox [formField]="form.price" />.
 * Its value is a number, or null when empty. A comma or a point both start
 * the cents, whatever the browser's language: a number box takes only one of
 * them, and drops the other without a word (12,50 became 1250).
 */
@Directive({
  selector: 'input[appPriceBox]',
  host: {
    type: 'text',
    inputmode: 'decimal',
    autocomplete: 'off',
    '[value]': 'text()',
    '(input)': 'text.set($any($event.target).value)',
    '(blur)': 'touch.emit()',
  },
})
export class PriceBoxDirective implements FormValueControl<number | null> {
  private readonly language = inject(LanguageService);
  private readonly session = inject(SessionService);

  readonly value = model<number | null>(null);
  readonly touch = output<void>();

  protected readonly text = transformedValue(this.value, {
    parse: (text: string) => {
      const currency = this.session.school()?.currency ?? 'EUR';
      const amount = readAmount(text, this.language.current(), currencyDecimals(currency));
      return amount === undefined ? { error: { kind: 'price' } } : { value: amount };
    },
    format: (amount) => (amount === null ? '' : amountText(amount, this.language.current())),
  });
}
