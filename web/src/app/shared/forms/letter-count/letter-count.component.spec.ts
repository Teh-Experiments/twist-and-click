import { Component, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { renderHost } from '../../../../testing/providers';
import { LetterCountComponent } from './letter-count.component';

@Component({
  imports: [FormField, LetterCountComponent],
  template: `
    <textarea [formField]="f.note"></textarea>
    <app-letter-count [field]="f.note" [max]="2000" />
  `,
})
class Host {
  readonly model = signal({ note: '' });
  readonly f = form(this.model);
}

describe('LetterCountComponent', () => {
  it('shows from near the limit, and how many letters are over it', () => {
    const { el, host, fixture } = renderHost(Host);
    const at = (letters: number) => {
      host.model.set({ note: 'x'.repeat(letters) });
      fixture.detectChanges();
      return el.querySelector('[data-testid=letters]')?.textContent?.trim();
    };
    expect(at(1599)).toBeUndefined();
    expect(at(1600)).toBe('1600 / 2000');
    expect(at(2000)).toBe('2000 / 2000');
    expect(at(2001)).toBe('validation.lettersOver.one');
    expect(at(2500)).toBe('validation.lettersOver.other');
  });
});
