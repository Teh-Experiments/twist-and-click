import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideTestApp, textOf } from '../../../../../testing/providers';
import { DisciplineBadgesComponent } from './discipline-badges.component';
import { DisciplineBadge } from './discipline-badges.utils';

@Component({
  imports: [DisciplineBadgesComponent],
  template: `<app-discipline-badges [badges]="badges()" />`,
})
class Host {
  readonly badges = signal<DisciplineBadge[]>([
    { id: 1, name: 'Lindy hop', short: 'LH', tint: '#3366ff', levels: ['Open'] },
    { id: 2, name: 'Balboa', short: 'BA', tint: '#ff6633', before: 'Summer' },
  ]);
}

describe('DisciplineBadgesComponent', () => {
  it('draws a coloured badge with the letters for each discipline, named with its levels for screen readers, faded from the term before', async () => {
    TestBed.configureTestingModule({ providers: provideTestApp() });
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const badges = el.querySelectorAll<HTMLElement>('[data-slot="discipline-badge"]');
    expect(badges.length).toBe(2);
    expect(badges[0].style.getPropertyValue('--tint')).toBe('#3366ff');
    expect(badges[0].querySelector('[aria-hidden="true"]')!.textContent).toBe('LH');
    expect(badges[0].querySelector('.sr-only')!.textContent).toBe('Lindy hop · Open');
    expect(badges[0].classList).not.toContain('opacity-50');
    expect(badges[1].querySelector('.sr-only')!.textContent).toBe('students.badgeBefore');
    expect(badges[1].classList).toContain('opacity-50');

    fixture.componentInstance.badges.set([]);
    await fixture.whenStable();
    expect(textOf(el)).toBe('—');
  });
});
