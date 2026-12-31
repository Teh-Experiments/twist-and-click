import { Directive, booleanAttribute, effect, input } from '@angular/core';
import { FieldTree } from '@angular/forms/signals';
import { same } from '../../changes.utils';
import { askBeforeLosing } from '../../unsaved/ask-before-losing.utils';
import { focusFirstError } from '../form-errors.utils';

/**
 * What every form of the app does, whatever it is for: sent with something
 * missing, it takes the person to the first field to fill in, which can be off
 * the screen; and left with changes not saved, it asks first.
 */
@Directive({
  // On every form by itself, as Angular's own.
  // eslint-disable-next-line @angular-eslint/directive-selector
  selector: 'form[formRoot]',
  host: { '(submit)': 'showProblem()' },
})
export class FormCareDirective {
  readonly formRoot = input.required<FieldTree<unknown>>();
  /** False where nothing worth asking about is lost: a password to confirm, a row that adds one thing. */
  readonly askToLeave = input(true, { transform: booleanAttribute });
  /** Something else in the form has changed: a picture, or what isn't one of its fields. */
  readonly alsoChanged = input(false);

  /** As it was before anyone typed in it, or as it was last saved. */
  private before: unknown;

  constructor() {
    effect(() => {
      const form = this.formRoot()();
      if (!form.dirty()) this.before = form.value();
    });
    askBeforeLosing(() => this.askToLeave() && (this.alsoChanged() || this.typed()));
  }

  private typed(): boolean {
    const form = this.formRoot()();
    return form.dirty() && !same(form.value(), this.before);
  }

  protected showProblem(): void {
    // Once the errors are drawn, and what was folded over them is open.
    setTimeout(() => {
      if (this.formRoot()().invalid()) focusFirstError(this.formRoot());
    });
  }
}
