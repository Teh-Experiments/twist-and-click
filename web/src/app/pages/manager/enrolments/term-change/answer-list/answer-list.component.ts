import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { LanguageService } from '../../../../../core/language.service';
import { SchoolClockService } from '../../../../../core/school-clock.service';
import { RenewingStudent } from '../../../../../core/school.model';
import { formatInstant } from '../../../../../shared/dates.utils';
import { classesWithRole } from '../../../../../shared/labels.utils';
import { UI } from '../../../../../shared/ui.imports';
import { Answer, AnswerGroup, answerGroups } from '../term-change.utils';

/** What the manager marked on a student; null takes the mark back. */
export interface Mark {
  student: RenewingStudent;
  goingOn: boolean | null;
}

/**
 * The students of a term that ends, by whether they go on, with the same two
 * buttons on every row. Pressing the one already chosen takes the mark back.
 * Those already in the new term can't be marked: they go on. Only the
 * students without an answer start open; searching opens every group.
 */
@Component({
  selector: 'app-answer-list',
  imports: [UI, RouterLink, HlmInputGroupImports],
  host: { class: 'flex flex-col gap-4' },
  templateUrl: './answer-list.component.html',
  styleUrl: './answer-list.component.scss',
})
export class AnswerListComponent {
  private readonly translate = inject(TranslateService);
  private readonly language = inject(LanguageService);
  private readonly clock = inject(SchoolClockService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  readonly students = input.required<RenewingStudent[]>();
  /** The new term's name, if it exists. */
  readonly next = input<string | null>(null);
  readonly marked = output<Mark>();

  protected readonly search = signal('');
  private readonly opened = signal<ReadonlySet<Answer>>(new Set(['unanswered']));
  protected readonly groups = computed(() => answerGroups(this.students(), this.search()));

  protected isOpen(key: Answer): boolean {
    return !!this.search().trim() || this.opened().has(key);
  }

  protected toggle(key: Answer): void {
    this.opened.update((set) => {
      const next = new Set(set);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  }

  /** The row moves to another group, so the focus goes to the same button of the next one. */
  protected press(group: AnswerGroup, index: number, value: boolean): void {
    const student = group.students[index];
    const after = group.students[index + 1] ?? group.students[index - 1];
    this.marked.emit({ student, goingOn: student.going_on === value ? null : value });
    afterNextRender(
      () => {
        const id = after ? `#answer-${after.id}-${value}` : `#answers-${group.key}`;
        this.host.nativeElement.querySelector<HTMLElement>(id)?.focus({ preventScroll: true });
      },
      { injector: this.injector },
    );
  }

  protected classesOf(s: RenewingStudent): string[] {
    return classesWithRole(s.classes, this.language.current(), (key) =>
      this.translate.instant(key),
    );
  }

  /** None of their classes is taught any more, so there is nothing to copy. */
  protected closed(s: RenewingStudent): boolean {
    return !s.enrolled && !s.classes.some((c) => c.runs);
  }

  protected day(instant: string): string {
    return formatInstant(instant, this.language.current(), this.clock.timezone(), {
      day: 'numeric',
      month: 'long',
    });
  }
}
