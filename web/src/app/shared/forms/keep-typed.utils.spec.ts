import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { resetToSaved } from './keep-typed.utils';

describe('resetToSaved', () => {
  function setup() {
    const model = signal({ name: '', hours: 2 });
    return TestBed.runInInjectionContext(() => ({ model, tree: form(model) }));
  }

  it('shows what was saved, with nothing left to save', () => {
    const { model, tree } = setup();
    tree.name().value.set(' Swing ');
    tree.name().markAsDirty();
    resetToSaved(tree, model(), { name: 'Swing', hours: 2 });
    expect(model()).toEqual({ name: 'Swing', hours: 2 });
    expect(tree().dirty()).toBe(false);
  });

  it('keeps what was typed since it was sent, as a change to save', () => {
    const { model, tree } = setup();
    tree.name().value.set('Swing');
    const sent = model();
    tree.hours().value.set(5);
    resetToSaved(tree, sent, { name: 'Swing', hours: 2 });
    expect(model()).toEqual({ name: 'Swing', hours: 5 });
    expect(tree.hours().dirty()).toBe(true);
    expect(tree.name().dirty()).toBe(false);
  });
});
