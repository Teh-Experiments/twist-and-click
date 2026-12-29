import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { LanguageService } from '../../../core/language.service';
import { clickButton, textOf } from '../../../../testing/providers';
import { AuthCardComponent } from './auth-card.component';
import { setupAuthPage } from '../../../../testing/auth.fixtures';

@Component({
  imports: [AuthCardComponent],
  template:
    '<app-auth-card title="Log in" subtitle="Welcome back"><p>form</p><p authFooter>foot</p></app-auth-card>',
})
class CardHost {}

describe('AuthCardComponent', () => {
  it('shows the school, the title and the content', () => {
    const { el } = setupAuthPage(CardHost);
    expect(textOf(el)).toContain('Swing Lab');
    expect(textOf(el)).toContain('Log in');
    expect(textOf(el)).toContain('Welcome back');
    expect(textOf(el)).toContain('form');
  });

  it('puts the footer under the languages', () => {
    const { el } = setupAuthPage(CardHost);
    expect(textOf(el).trim()).toMatch(/English.*foot$/s);
  });

  it('shows the flag of each language', async () => {
    const { el, fixture } = setupAuthPage(CardHost);
    await fixture.whenStable();
    const flags = [...el.querySelectorAll('button[lang] ng-icon')].map((i) => i.innerHTML);
    expect(flags.length).toBe(4);
    expect(flags[1]).toContain('flag-united-kingdom');
  });

  it('switches the language', () => {
    const { el } = setupAuthPage(CardHost);
    const use = vi.spyOn(TestBed.inject(LanguageService), 'use').mockResolvedValue(true);
    clickButton(el, 'English');
    expect(use).toHaveBeenCalledWith('en');
  });
});
