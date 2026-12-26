import { Component, signal } from '@angular/core';
import { renderHost, textOf } from '../../../../testing/providers';
import { DateCircleComponent } from './date-circle.component';

@Component({
  imports: [DateCircleComponent],
  template:
    '<app-date-circle weekday="Mon" day="21" [tint]="tint()" [today]="today()" [holiday]="holiday()" />',
})
class DateCircleHost {
  tint = signal<string | null>(null);
  today = signal(false);
  holiday = signal(false);
}

describe('DateCircleComponent', () => {
  it('colours the day: plain, by discipline, a holiday, or today', () => {
    const { el, host, fixture } = renderHost(DateCircleHost);
    const circle = el.querySelector<HTMLElement>('app-date-circle')!;
    expect(textOf(el)).toContain('Mon');
    expect(textOf(el)).toContain('21');
    expect(circle.className).toContain('bg-muted');
    expect(circle.classList).not.toContain('tint');

    host.tint.set('#123456');
    fixture.detectChanges();
    expect(circle.classList).toContain('tint');
    expect(circle.style.getPropertyValue('--tint')).toBe('#123456');
    expect(circle.className).toContain('bg-(--tint-tile)');

    host.holiday.set(true);
    fixture.detectChanges();
    expect(circle.className).toContain('bg-pink');
    expect(circle.classList).not.toContain('tint');

    host.today.set(true);
    fixture.detectChanges();
    expect(circle.className).toContain('bg-primary');
  });
});
