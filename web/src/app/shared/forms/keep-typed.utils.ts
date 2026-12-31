import { FieldTree } from '@angular/forms/signals';
import { changesOf } from '../changes.utils';

/**
 * After saving a form that stays on the page: shows what was saved. What was
 * typed since it was sent stays, as a change not saved yet.
 */
export function resetToSaved<T extends object>(form: FieldTree<T>, sent: T, saved: T): void {
  const typed = changesOf(form().value(), sent);
  form().reset({ ...saved, ...typed } as never);
  for (const key of Object.keys(typed))
    (form[key as keyof typeof form] as FieldTree<unknown>)().markAsDirty();
}
