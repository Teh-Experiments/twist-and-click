/*
 * Every spec file starts at noon (UTC) on this day, whatever the calendar says:
 * the examples in the fixtures have dates, and a term of theirs that is over by
 * now would change what the pages do. The clock still moves, and a spec that needs
 * another moment sets it with vi.useFakeTimers() and vi.setSystemTime().
 */
const TODAY = '2026-12-22T12:00:00Z';
// Spec files can share one page: the browser's own Date is kept, not wrapped again by each.
const kept = globalThis as typeof globalThis & { realDate?: DateConstructor };
const RealDate = (kept.realDate ??= Date);
const shift = RealDate.parse(TODAY) - RealDate.now();
const now = () => RealDate.now() + shift;
globalThis.Date = new Proxy(RealDate, {
  construct: (real, args, newTarget) =>
    Reflect.construct(real, args.length ? args : [now()], newTarget),
  get: (real, key) => (key === 'now' ? now : Reflect.get(real, key)),
});

// jsdom has no scrollIntoView; dropdown lists call it to keep the highlighted option in view.
Element.prototype.scrollIntoView ??= () => undefined;

// jsdom has no ResizeObserver either; the dropdown button measures itself with one.
globalThis.ResizeObserver ??= class {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
};

// Spec files can share one page: what one leaves stored must not change the next.
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});
