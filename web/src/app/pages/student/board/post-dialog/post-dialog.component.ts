import { Component, computed, inject, signal } from '@angular/core';
import { form, required } from '@angular/forms/signals';
import { TranslateService } from '@ngx-translate/core';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmToggleGroupImports } from '@spartan-ng/helm/toggle-group';
import { BoardApiService } from '../../../../core/board-api.service';
import { LanguageService } from '../../../../core/language.service';
import {
  BoardCompany,
  BoardGoal,
  BoardKind,
  BoardOptions,
  BoardTime,
  NewBoardPost,
} from '../../../../core/models/board.model';
import { DanceRole } from '../../../../core/models/enrolments.model';
import { NotifyService } from '../../../../core/notify.service';
import { BulletinBoardService } from '../../../../core/bulletin-board.service';
import { weekdayNames } from '../../../../shared/dates.utils';
import { holdDialogWhile, injectDialogRef } from '../../../../shared/dialog.service';
import { FORM } from '../../../../shared/form.imports';
import { ChipsComponent } from '../../../../shared/forms/chips/chips.component';
import { sendForm } from '../../../../shared/forms/form-errors.utils';
import { SelectOption } from '../../../../shared/forms/select/select.component';
import { ROLES, classLabel } from '../../../../shared/labels.utils';
import { loader } from '../../../../shared/loader.utils';
import { UI } from '../../../../shared/ui.imports';
import { BOARD_COMPANIES, BOARD_GOALS, BOARD_TIMES } from '../board.utils';

interface PostForm {
  kind: BoardKind;
  /** The class, with its term. */
  class: BoardOptions['classes'][number] | null;
  discipline_id: number | null;
  level_id: number | null;
  company: BoardCompany;
  role: DanceRole | null;
  /** None for no preference, as in the times. */
  weekdays: number[];
  times: BoardTime[];
  goals: BoardGoal[];
}

/**
 * A new post on the bulletin board. Everything is chosen from options, so
 * there is nothing for the school to watch over. Closes with true once it is up.
 */
@Component({
  selector: 'app-post-dialog',
  // Large text on a phone: shrink to the dialog instead of running off its side.
  host: { class: 'flex min-w-0 flex-col gap-6' },
  imports: [UI, FORM, HlmDialogImports, HlmToggleGroupImports, ChipsComponent],
  templateUrl: './post-dialog.component.html',
  styleUrl: './post-dialog.component.scss',
})
export class PostDialogComponent {
  private readonly api = inject(BoardApiService);
  private readonly board = inject(BulletinBoardService);
  private readonly language = inject(LanguageService);
  private readonly notify = inject(NotifyService);
  private readonly translate = inject(TranslateService);
  protected readonly ref = injectDialogRef<boolean>();
  protected readonly held = holdDialogWhile(() => this.form().submitting());

  protected readonly model = signal<PostForm>({
    kind: 'class',
    class: null,
    discipline_id: null,
    level_id: null,
    company: 'person',
    role: null,
    weekdays: [],
    times: [],
    goals: [],
  });
  protected readonly error = signal('');
  protected readonly form = form(
    this.model,
    (p) => {
      const practice = () => this.model().kind === 'practice';
      required(p.class, { when: () => !practice() });
      required(p.discipline_id, { when: practice });
      required(p.role, { when: () => this.hasRole() });
    },
    { submission: { action: (f) => sendForm(f, this.error, this.translate, () => this.send()) } },
  );

  protected readonly options = loader(
    () => true,
    async () => {
      const options = await this.api.options();
      this.model.update((m) => ({
        ...m,
        kind: options.classes.length ? 'class' : 'practice',
        discipline_id: options.styles.length === 1 ? options.styles[0].id : null,
      }));
      return options;
    },
  );

  protected readonly kinds: BoardKind[] = ['class', 'practice'];
  protected readonly classOptions = computed<SelectOption[]>(() =>
    (this.options.value()?.classes ?? []).map((row) => ({
      value: row,
      label: classLabel(row.class, this.language.current()),
      // The class alone fills a phone: the term, which tells two apart, goes under it.
      sub: row.term.name,
    })),
  );
  protected readonly styleOptions = computed<SelectOption[]>(() =>
    (this.options.value()?.styles ?? []).map((s) => ({ value: s.id, label: s.name })),
  );
  private readonly style = computed(() =>
    this.options.value()?.styles.find((s) => s.id === this.model().discipline_id),
  );
  protected readonly levelOptions = computed<SelectOption[]>(() => [
    { value: null, key: 'board.anyLevel' },
    ...(this.style()?.levels ?? []).map((l) => ({ value: l.id, label: l.name })),
  ]);
  /** Couples only make sense in a style danced with a partner. */
  protected readonly companyOptions = computed<SelectOption[]>(() =>
    BOARD_COMPANIES.filter((c) => c !== 'couples' || this.style()?.partnered).map((value) => ({
      value,
      key: `board.form.companies.${value}`,
    })),
  );
  /** What they dance only matters to find one person for a style with leaders and followers. */
  protected readonly hasRole = computed(() => {
    const { kind, company } = this.model();
    return kind === 'class' || (company === 'person' && !!this.style()?.partnered);
  });
  protected readonly roleOptions: SelectOption[] = ROLES.map((r) => ({
    value: r,
    key: `board.looksFor.${r}`,
  }));
  protected readonly dayOptions = computed(() =>
    weekdayNames(this.language.current(), 'short').map((label, i) => ({ value: i + 1, label })),
  );
  protected readonly timeOptions = BOARD_TIMES.map((value) => ({
    value,
    key: `board.times.${value}`,
  }));
  protected readonly goalOptions = BOARD_GOALS.map((value) => ({
    value,
    key: `board.goals.${value}`,
  }));

  protected pickKind(kind: unknown): void {
    this.form.kind().value.set(kind as BoardKind);
  }

  /** The levels of one style are not those of another, and there are no couples in one danced alone. */
  protected styleChanged(id: unknown): void {
    this.form.level_id().value.set(null);
    const style = this.options.value()?.styles.find((s) => s.id === id);
    if (!style?.partnered && this.model().company === 'couples')
      this.form.company().value.set('person');
  }

  private async send(): Promise<void> {
    await this.board.post(this.toSend());
    this.notify.success('board.form.posted');
    this.ref.close(true);
  }

  private toSend(): NewBoardPost {
    const m = this.model();
    if (m.kind === 'class')
      return {
        kind: m.kind,
        role: m.role,
        dance_class_id: m.class!.class.id,
        term_id: m.class!.term.id,
      };
    return {
      kind: m.kind,
      company: m.company,
      role: this.hasRole() ? m.role : null,
      discipline_id: m.discipline_id!,
      level_id: m.level_id,
      weekdays: m.weekdays,
      times: m.times,
      goals: m.goals,
    };
  }
}
