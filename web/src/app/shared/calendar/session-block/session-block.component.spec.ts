import { TestBed } from '@angular/core/testing';
import { calendarSession } from '../../../../testing/fixtures';
import { provideTestApp } from '../../../../testing/providers';
import { SessionBlockComponent } from './session-block.component';

describe('SessionBlockComponent', () => {
  function render(over: Parameters<typeof calendarSession>[0] = {}, compact = false) {
    TestBed.configureTestingModule({
      imports: [SessionBlockComponent],
      providers: [provideTestApp()],
    });
    const fixture = TestBed.createComponent(SessionBlockComponent);
    fixture.componentRef.setInput('session', calendarSession(over));
    fixture.componentRef.setInput('compact', compact);
    fixture.componentRef.setInput('link', '/manager/sessions');
    fixture.componentRef.setInput('editable', true);
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('links to the date and shows time, class and who is coming', () => {
    const { el } = render();
    const link = el.querySelector('a')!;
    expect(link.getAttribute('href')).toMatch(/^\/manager\/sessions\/\d+$/);
    expect(el.textContent).toContain('dashboard.coming');
    expect(el.querySelector('[data-testid="class-name"]')!.className).toContain('hyphens-auto');
  });

  it('marks a date that someone else teaches', () => {
    const { el } = render({ own_teachers: { usual: 'Lucía', guest: null } });
    expect(el.querySelector('[data-testid="moved"]')).not.toBeNull();
  });

  it('can link elsewhere without the pencil, for teachers', () => {
    TestBed.configureTestingModule({
      imports: [SessionBlockComponent],
      providers: [provideTestApp()],
    });
    const fixture = TestBed.createComponent(SessionBlockComponent);
    fixture.componentRef.setInput('session', calendarSession());
    fixture.componentRef.setInput('link', '/teacher/sessions');
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('a')!.getAttribute('href')).toMatch(/^\/teacher\/sessions\/\d+$/);
    expect(el.querySelector('a')!.className).toContain('pe-2');
    expect(el.querySelector('[data-testid="edit-weekly"]')).toBeNull();
  });

  it('keeps room for the pencil in wide lists', () => {
    const { el } = render();
    expect(el.querySelector('a')!.className).toContain('pe-8');
    expect(el.querySelector('[data-testid="edit-weekly"]')!.parentElement!.className).not.toContain(
      'opacity-0',
    );
  });

  it('gives the text the whole width in the week grid and shows the pencil on hover', () => {
    const { el } = render({}, true);
    expect(el.querySelector('a')!.className).toContain('pe-2');
    expect(el.querySelector('a')!.className).not.toContain('pe-8');
    expect(el.querySelector('[data-testid="edit-weekly"]')!.parentElement!.className).toContain(
      'group-hover:opacity-100',
    );
  });

  it('emits the weekly class to edit, named with its level', () => {
    const { fixture, el } = render();
    const edit = vi.fn();
    fixture.componentInstance.edit.subscribe(edit);
    const pencil = el.querySelector<HTMLButtonElement>('[data-testid="edit-weekly"]')!;
    expect(pencil.getAttribute('aria-label')).toContain(' · ');
    pencil.click();
    expect(edit).toHaveBeenCalledWith(fixture.componentInstance.session().class.id);
  });

  it('gives only the figures in a narrow column, with the words for screen readers', () => {
    const { fixture, el } = render({
      counts: { enrolled: 10, coming: 8, claimed: 1, visitors: 0, missing: null },
    });
    fixture.componentRef.setInput('compact', true);
    fixture.detectChanges();
    const coming = el.querySelector('[data-testid="coming"]')!;
    expect(coming.querySelector('[aria-hidden="true"]:not(ng-icon)')!.textContent).toBe('8/10');
    expect(coming.querySelector('[data-testid="has-spots"]')).not.toBeNull();
    expect(coming.querySelector('.sr-only')!.textContent).toBe('dashboard.comingWithSpots.other');
  });

  it('gives the total alone when open spots bring more than are enrolled', () => {
    const figure = (over: Parameters<typeof calendarSession>[0]) => {
      TestBed.resetTestingModule();
      return render(over, true).el.querySelector('[data-testid="coming"]')!;
    };
    const beyond = figure({
      counts: { enrolled: 13, coming: 16, claimed: 3, visitors: 0, missing: null },
    });
    expect(beyond.querySelector('[aria-hidden="true"]:not(ng-icon)')!.textContent).toBe('16');
    const none = figure({
      counts: { enrolled: 10, coming: 9, claimed: 0, visitors: 0, missing: null },
    });
    expect(none.querySelector('[aria-hidden="true"]:not(ng-icon)')!.textContent).toBe('9/10');
    expect(none.querySelector('[data-testid="has-spots"]')).toBeNull();
    expect(none.querySelector('[data-testid="has-visitors"]')).toBeNull();
    const visited = figure({
      counts: { enrolled: 10, coming: 11, claimed: 0, visitors: 1, missing: null },
    });
    expect(visited.querySelector('[data-testid="has-visitors"]')!.textContent).toContain('+1');
    expect(visited.querySelector('[aria-hidden="true"]:not(ng-icon)')!.textContent).toBe('10/10');
  });

  it('marks a cancelled date and a missing role', () => {
    const cancelled = render({ status: 'cancelled', cancel_reason: 'holiday' }).el;
    expect(cancelled.textContent).toContain('calendar.cancelledHoliday');
    TestBed.resetTestingModule();
    const missing = render({
      counts: {
        enrolled: 10,
        coming: 9,
        claimed: 0,
        visitors: 0,
        missing: { role: 'leader', count: 1 },
      },
    }).el;
    expect(missing.querySelector('[data-testid="missing-role"]')).not.toBeNull();
  });
});
