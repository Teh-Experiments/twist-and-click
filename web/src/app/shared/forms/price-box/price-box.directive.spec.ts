import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form, min } from '@angular/forms/signals';
import { fill, renderHost, textOf } from '../../../../testing/providers';
import { school } from '../../../../testing/fixtures';
import { LanguageService } from '../../../core/language.service';
import { SessionService } from '../../../core/session.service';
import { FORM } from '../../form.imports';

@Component({
  imports: [FORM],
  template: `<input hlmInput appPriceBox id="price" [formField]="form.price" />
    <app-field-error [field]="form.price" />`,
})
class Host {
  readonly model = signal<{ price: number | null }>({ price: 12.5 });
  readonly form = form(this.model, (p) => min(p.price, 0));
}

describe('PriceBoxDirective', () => {
  function render(lang = 'es') {
    const rendered = renderHost(Host);
    TestBed.inject(LanguageService).current.set(lang);
    rendered.fixture.detectChanges();
    const box = rendered.el.querySelector<HTMLInputElement>('#price')!;
    const type = (text: string) => {
      fill(rendered.el, '#price', text);
      box.dispatchEvent(new Event('blur'));
      rendered.fixture.detectChanges();
    };
    return { ...rendered, box, type };
  }

  it('shows a price as the language writes it', () => {
    expect(render('es').box.value).toBe('12,5');
    TestBed.resetTestingModule();
    expect(render('en').box.value).toBe('12.5');
  });

  it('takes a comma or a point, and leaves what was typed', () => {
    const { host, box, type } = render('en');
    type('49,90');
    expect(host.model().price).toBe(49.9);
    expect(box.value).toBe('49,90');
    type('49.95');
    expect(host.model().price).toBe(49.95);
    type('');
    expect(host.model().price).toBeNull();
  });

  it('reads three decimals in a currency that has them', () => {
    const { host, type } = render();
    type('12.500');
    expect(host.model().price).toBe(12500);
    TestBed.inject(SessionService).school.set({ ...school(), currency: 'KWD' });
    type('12.500 ');
    expect(host.model().price).toBe(12.5);
  });

  it('says when it is not a price', () => {
    const { host, el, type } = render();
    type('twenty');
    expect(host.form().valid()).toBe(false);
    expect(textOf(el)).toContain('validation.invalid');
    type('-3');
    expect(host.form().valid()).toBe(false);
    type('20');
    expect(host.form().valid()).toBe(true);
    expect(textOf(el)).not.toContain('validation.invalid');
  });

  it('follows a change made by the page', () => {
    const { host, fixture, box } = render();
    host.model.set({ price: 7 });
    fixture.detectChanges();
    expect(box.value).toBe('7');
  });
});
