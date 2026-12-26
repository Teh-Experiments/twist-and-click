/**
 * The fields that have somewhere to show an error: each <app-field-error> on
 * the page counts its own. sendForm asks here, so that a refusal about a
 * field without one is still said, as a message for the whole form.
 */
const places = new WeakMap<object, number>();

/** Counts a place for a field (its state); call what it returns when the place goes. */
export function addErrorPlace(state: object): () => void {
  places.set(state, (places.get(state) ?? 0) + 1);
  return () => places.set(state, (places.get(state) ?? 1) - 1);
}

export function hasErrorPlace(state: object): boolean {
  return (places.get(state) ?? 0) > 0;
}
