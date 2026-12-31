import { Component, ElementRef, inject, computed, input, model, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { NgIcon } from '@ng-icons/core';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { Student } from '../../core/school.model';
import { countKey } from '../labels.utils';
import { plainText } from '../lists.utils';
import { searchPeople } from '../people-search.utils';
import { focusInside } from '../forms/focus-inside.utils';

let nextId = 0;

/**
 * Finds one student by part of their name, email or phone, accents or not. Clicking a suggestion
 * picks it; when only one student matches, or the text is exactly one
 * student's name or email, that student is picked without clicking. Enter
 * picks the highlighted suggestion. Typing again drops the pick.
 */
@Component({
  selector: 'app-student-search',
  host: { class: 'relative block' },
  imports: [HlmInputImports, NgIcon, TranslatePipe],
  templateUrl: './student-search.component.html',
  styleUrl: './student-search.component.scss',
})
export class StudentSearchComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  /** Who can be picked. */
  readonly students = input.required<Student[]>();
  /** Translation keys: the box's name for screen readers, its hint, and what to say when nobody matches. */
  readonly label = input('enrolments.addStudent');
  readonly placeholder = input('enrolments.searchStudent');
  readonly noMatch = input('enrolments.noMatch');
  readonly inputId = input<string>();
  /** The student picked. */
  readonly value = model<Student | null>(null);

  /** Set by the form it is a field of. */
  readonly invalid = input(false);
  readonly touched = input(false);

  protected readonly listId = `student-search-${nextId++}`;
  protected readonly countKey = countKey;
  private readonly typed = signal('');
  /** What the box shows: the name of whoever was clicked, else what was typed. */
  protected readonly text = signal('');
  protected readonly clicked = signal(false);
  /** The suggestion Enter would pick. */
  protected readonly active = signal(0);

  protected readonly matches = computed(() => {
    const typed = this.typed();
    return plainText(typed) ? searchPeople(this.students(), typed).slice(0, 20) : [];
  });
  protected readonly searching = computed(() => !!this.typed().trim() && !this.clicked());

  /** For the form, which goes to the first field with an error. */
  focus(options?: FocusOptions): void {
    focusInside(this.host, options);
  }

  protected optionId(i: number): string {
    return `${this.listId}-${i}`;
  }

  protected type(text: string): void {
    this.text.set(text);
    this.typed.set(text);
    this.clicked.set(false);
    this.active.set(0);
    this.value.set(this.onlyMatch());
  }

  protected pick(s: Student): void {
    this.text.set(s.name);
    this.clicked.set(true);
    this.value.set(s);
  }

  /** Empties the box, ready for the next student. */
  clear(): void {
    this.type('');
  }

  /** Arrow keys move through the suggestions; Enter picks one before the form is sent. */
  protected onKey(event: KeyboardEvent): void {
    const n = this.matches().length;
    if (!this.searching() || !n) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.show((this.active() + 1) % n);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.show((this.active() - 1 + n) % n);
    } else if (event.key === 'Enter' && !this.value()) {
      event.preventDefault();
      this.pick(this.matches()[this.active()]);
    }
  }

  /** Highlights a suggestion and brings it into view: the list scrolls. */
  private show(i: number): void {
    this.active.set(i);
    document.getElementById(this.optionId(i))?.scrollIntoView?.({ block: 'nearest' });
  }

  private onlyMatch(): Student | null {
    const q = plainText(this.typed());
    const matches = this.matches();
    if (matches.length === 1) return matches[0];
    return matches.find((s) => plainText(s.name) === q || plainText(s.email) === q) ?? null;
  }
}
