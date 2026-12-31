import { Component, signal, viewChild } from '@angular/core';
import { student } from '../../../testing/fixtures';
import { clickButton, fill, renderHost, settle, textOf } from '../../../testing/providers';
import { Student } from '../../core/school.model';
import { StudentSearchComponent } from './student-search.component';

@Component({
  imports: [StudentSearchComponent],
  template: `<app-student-search
    inputId="who"
    label="x.label"
    placeholder="x.hint"
    noMatch="x.nobody"
    [students]="students"
    [(value)]="value"
  />`,
})
class Host {
  students = [
    student({ id: 1, name: 'Ana Gil', email: 'ana@example.com' }),
    student({ id: 2, name: 'Anabel Ros', email: 'bel@example.com' }),
    student({ id: 3, name: 'Ana', email: 'ana2@example.com' }),
    student({ id: 9, name: 'Álvaro Núñez', email: 'al@example.com' }),
  ];
  value = signal<Student | null>(null);
  search = viewChild.required(StudentSearchComponent);
}

describe('StudentSearchComponent', () => {
  it('suggests students and picks the one clicked, until something else is typed', async () => {
    const { fixture, el, host } = renderHost(Host);
    const input = el.querySelector<HTMLInputElement>('#who')!;
    expect(input.placeholder).toBe('x.hint');
    expect(input.getAttribute('aria-label')).toBe('x.label');
    fill(el, '#who', 'an');
    await settle(fixture);
    expect(input.getAttribute('aria-expanded')).toBe('true');
    expect(el.querySelectorAll('[role=option]')).toHaveLength(3);
    const said = () => textOf(el.querySelector<HTMLElement>('[role=status]')!).trim();
    expect(said()).toBe('enrolments.matches.other');
    expect(host.value()).toBeNull();
    clickButton(el, 'Anabel');
    await settle(fixture);
    expect(host.value()!.id).toBe(2);
    expect(input.value).toBe('Anabel Ros');
    expect(said()).toBe('enrolments.picked');
    expect(input.hasAttribute('aria-activedescendant')).toBe(false);
    expect(el.querySelector('[role=listbox]')).toBeNull();
    fill(el, '#who', 'an');
    await settle(fixture);
    expect(host.value()).toBeNull();
  });

  it('picks the only match and an exact name, and says when nobody matches', async () => {
    const { fixture, el, host } = renderHost(Host);
    fill(el, '#who', 'bel@');
    expect(host.value()!.id).toBe(2);
    fill(el, '#who', 'ana');
    expect(host.value()!.id).toBe(3);
    fill(el, '#who', 'zzz');
    await settle(fixture);
    expect(host.value()).toBeNull();
    expect(textOf(el)).toContain('x.nobody');
    host.search().clear();
    await settle(fixture);
    expect(textOf(el).trim()).toBe('');
    expect(el.querySelector<HTMLInputElement>('#who')!.value).toBe('');
  });

  it('works with the arrow keys and Enter', async () => {
    const { fixture, el, host } = renderHost(Host);
    const key = (k: string) =>
      el.querySelector('#who')!.dispatchEvent(new KeyboardEvent('keydown', { key: k }));
    key('ArrowDown');
    fill(el, '#who', 'an');
    key('ArrowDown');
    key('ArrowUp');
    key('ArrowUp');
    await settle(fixture);
    const third = el.querySelectorAll('[role=option]')[2];
    expect(third.getAttribute('aria-selected')).toBe('true');
    expect(el.querySelector('#who')!.getAttribute('aria-activedescendant')).toBe(third.id);
    key('Tab');
    expect(host.value()).toBeNull();
    key('Enter');
    expect(host.value()!.id).toBe(3);
  });

  it('finds names without their accents', async () => {
    const { fixture, el, host } = renderHost(Host);
    fill(el, '#who', 'alvaro nun');
    await settle(fixture);
    expect(host.value()?.id).toBe(9);
  });

  it('takes the keyboard when a form sends the person to it', () => {
    const { el, host } = renderHost(Host);
    document.body.append(el);
    host.search().focus();
    expect(document.activeElement?.id).toBe('who');
  });
});
