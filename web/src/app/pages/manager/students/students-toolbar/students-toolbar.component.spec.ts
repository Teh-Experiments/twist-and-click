import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { choose, provideTestApp, settle, textOf } from '../../../../../testing/providers';
import { SelectOption } from '../../../../shared/forms/select/select.component';
import { StudentsToolbarComponent } from './students-toolbar.component';

@Component({
  imports: [StudentsToolbarComponent],
  template: `<app-students-toolbar
    [query]="query()"
    [termOptions]="terms"
    [termId]="7"
    [disciplineOptions]="disciplines"
    [disciplineIds]="[]"
    [filtered]="filtered()"
    (queryChange)="events.push(['q', $event])"
    (termChange)="events.push(['term', $event])"
    (disciplinesChange)="events.push(['disciplines', $event])"
    (cleared)="events.push(['cleared'])"
  />`,
})
class Host {
  readonly query = signal('');
  readonly filtered = signal(true);
  readonly terms: SelectOption<number>[] = [
    { value: 7, label: 'Autumn' },
    { value: 8, label: 'Winter' },
  ];
  readonly disciplines: SelectOption<number>[] = [{ value: 1, label: 'Balboa' }];
  readonly events: unknown[][] = [];
}

describe('StudentsToolbarComponent', () => {
  async function render() {
    TestBed.configureTestingModule({ imports: [Host], providers: [provideTestApp()] });
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const box = el.querySelector<HTMLInputElement>('input[type="search"]')!;
    return { fixture, el, box, host: fixture.componentInstance };
  }

  function type(box: HTMLInputElement, text: string) {
    box.value = text;
    box.dispatchEvent(new Event('input'));
  }

  it('sends the search once typing pauses', async () => {
    const { box, host } = await render();
    vi.useFakeTimers();
    type(box, 'iv');
    type(box, 'iván');
    vi.advanceTimersByTime(300);
    vi.useRealTimers();
    expect(host.events).toEqual([['q', 'iván']]);
  });

  it('shows the search it is given, as on Back', async () => {
    const { fixture, box, host } = await render();
    host.query.set('lola');
    await settle(fixture);
    expect(box.value).toBe('lola');
  });

  it('passes on the term and disciplines chosen', async () => {
    const { fixture, el, host } = await render();
    choose(el, '#students-term', 'Winter');
    choose(el, '#students-disciplines', 'Balboa');
    await settle(fixture);
    expect(host.events).toEqual([
      ['term', 8],
      ['disciplines', [1]],
    ]);
  });

  it('clears everything, the search waiting to go out too', async () => {
    const { fixture, el, box, host } = await render();
    vi.useFakeTimers();
    type(box, 'iv');
    fixture.detectChanges();
    [...el.querySelectorAll('button')]
      .find((b) => textOf(b).includes('students.clearFilters'))!
      .click();
    vi.advanceTimersByTime(300);
    vi.useRealTimers();
    expect(host.events).toEqual([['cleared']]);
    await settle(fixture);
    expect(box.value).toBe('');

    host.filtered.set(false);
    await settle(fixture);
    expect(textOf(el)).not.toContain('students.clearFilters');
  });
});
