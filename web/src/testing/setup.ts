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
