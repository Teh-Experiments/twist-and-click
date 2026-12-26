import { TestBed } from '@angular/core/testing';
import { progress } from '../../../../../testing/progress.fixtures';
import { provideTestApp, textOf } from '../../../../../testing/providers';
import { autoColour } from '../../../../shared/discipline-colour.utils';
import { ActivityGridComponent } from './activity-grid.component';

describe('ActivityGridComponent', () => {
  function render() {
    TestBed.configureTestingModule({
      imports: [ActivityGridComponent],
      providers: [provideTestApp()],
    });
    const fixture = TestBed.createComponent(ActivityGridComponent);
    fixture.componentRef.setInput('activity', progress().activity);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const day = (date: string) => el.querySelector<HTMLElement>(`[data-day="${date}"]`);
    return { fixture, el, day };
  }

  it('draws a square per day up to today, by what happened', () => {
    const { el, day } = render();
    expect(el.querySelectorAll('[data-day]').length).toBe(22);
    expect(day('2027-01-05')!.dataset['state']).toBe('danced');
    expect(day('2027-01-07')!.className).toContain('bg-(--tint-fill)');
    expect(day('2027-01-07')!.querySelectorAll('[data-testid=slice]').length).toBe(0);
    expect(day('2027-01-14')!.dataset['state']).toBe('missed');
    expect(day('2027-01-14')!.className).toContain('border-(--tint-fill)');
    expect(day('2027-01-01')!.dataset['state']).toBe('holiday');
    // A recovery has no dance style: it takes the school's colour.
    expect(day('2027-01-08')!.className).toContain('bg-primary');
    expect(day('2027-01-02')!.tagName).toBe('SPAN');
    expect(day('2027-01-18')!.className).toContain('ring-2');
    expect(day('2027-01-19')).toBe(null);
    expect(textOf(el)).toContain('dic');
    expect(textOf(el)).toContain('ene');
  });

  it('is one stop for the keyboard, with the arrows from day to day', () => {
    const { el, fixture } = render();
    document.body.append(el);
    const stops = () => [...el.querySelectorAll<HTMLElement>('button[tabindex="0"]')];
    expect(stops().map((b) => b.dataset['day'])).toEqual(['2027-01-14']);
    const press = (key: string) => {
      stops()[0].dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      fixture.detectChanges();
    };
    press('ArrowUp');
    expect(document.activeElement).toBe(stops()[0]);
    expect(stops().map((b) => b.dataset['day'])).toEqual(['2027-01-12']);
    press('x');
    expect(stops()[0].dataset['day']).toBe('2027-01-12');
    el.remove();
  });

  it('splits a day with several classes into a stripe per class, in its colour', () => {
    const { day } = render();
    const busy = day('2027-01-05')!;
    expect(busy.className).toContain('flex-col');
    expect(busy.className).not.toContain('bg-(--tint-fill)');
    const slices = [...busy.querySelectorAll<HTMLElement>('[data-testid=slice]')];
    expect(slices.length).toBe(2);
    expect(slices.every((s) => s.className.includes('bg-(--tint-fill)'))).toBe(true);
    expect(slices.map((s) => s.style.getPropertyValue('--tint'))).toEqual([
      autoColour(1),
      autoColour(2),
    ]);
  });

  it('says what happened on a day, not only how much', () => {
    const { day } = render();
    const says = (date: string) => day(date)!.getAttribute('aria-label');
    expect(says('2027-01-05')).toBe(
      'martes, 5 de enero: Lindy hop, progress.outcome.danced; Balboa, progress.kind.spot',
    );
    expect(says('2027-01-08')).toContain(': progress.kind.recovery, progress.outcome.danced');
    expect(says('2027-01-14')).toContain(': Lindy hop, progress.outcome.late');
    expect(says('2027-01-01')).toContain(': progress.legend.holiday, New year');
  });

  it('draws a missed class as an outlined stripe, and a recovery in the school colour', () => {
    const activity = progress().activity;
    TestBed.configureTestingModule({
      imports: [ActivityGridComponent],
      providers: [provideTestApp()],
    });
    const fixture = TestBed.createComponent(ActivityGridComponent);
    fixture.componentRef.setInput('activity', {
      ...activity,
      days: [
        activity.days[0],
        { ...activity.days[0], start: '20:00', outcome: 'notice' },
        { ...activity.days[0], kind: 'recovery', discipline: null, start: null },
        { ...activity.days[0], kind: 'recovery', discipline: null, start: null, outcome: 'late' },
      ],
    });
    fixture.detectChanges();
    const slices = [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>(
        '[data-day="2027-01-05"] [data-testid=slice]',
      ),
    ].map((s) => s.className);
    expect(slices[0]).toContain('bg-(--tint-fill)');
    expect(slices[1]).toContain('border-(--tint-fill)');
    expect(slices[2]).toContain('bg-primary');
    expect(slices[3]).toContain('border-primary');
  });

  it('lists what happened on the day picked, and folds it on a second click', () => {
    const { el, day, fixture } = render();
    expect(el.querySelector('[data-testid=picked-day]')).toBe(null);
    day('2027-01-05')!.click();
    fixture.detectChanges();
    const picked = () => textOf(el.querySelector<HTMLElement>('[data-testid=picked-day]')!);
    expect(picked()).toContain('martes, 5 de enero');
    expect(picked()).toContain('Lindy hop · Intermediate19:00· progress.outcome.danced');
    expect(picked()).toContain('Balboa · Beginners20:30· progress.kind.spot');
    expect(day('2027-01-05')!.getAttribute('aria-pressed')).toBe('true');

    day('2027-01-08')!.click();
    fixture.detectChanges();
    expect(picked()).toContain('progress.kind.recovery');
    day('2027-01-01')!.click();
    fixture.detectChanges();
    expect(picked()).toContain('New year');
    day('2027-01-14')!.click();
    fixture.detectChanges();
    expect(picked()).toContain('progress.outcome.late');

    day('2027-01-14')!.click();
    fixture.detectChanges();
    expect(el.querySelector('[data-testid=picked-day]')).toBe(null);
  });
});
