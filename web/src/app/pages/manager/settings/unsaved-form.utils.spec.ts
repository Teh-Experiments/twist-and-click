import { signal } from '@angular/core';
import { unsavedForm } from './unsaved-form.utils';

describe('unsavedForm', () => {
  const setUp = () => {
    const settings = signal({ name: 'Swing Lab', skin: 'neon' });
    return { settings, model: unsavedForm(settings, (s) => ({ name: s.name })) };
  };

  it('follows the saved settings while nothing is being changed', () => {
    const { settings, model } = setUp();
    expect(model()).toEqual({ name: 'Swing Lab' });
    settings.set({ name: 'Lab', skin: 'neon' });
    expect(model()).toEqual({ name: 'Lab' });
  });

  it('keeps what is not saved yet when another section saves', () => {
    const { settings, model } = setUp();
    model.set({ name: 'Swing Lab Norte' });
    settings.set({ name: 'Swing Lab', skin: 'bosque' });
    expect(model()).toEqual({ name: 'Swing Lab Norte' });
  });

  it('follows them again once it is saved', () => {
    const { settings, model } = setUp();
    model.set({ name: 'Madrid' });
    settings.set({ name: 'Madrid', skin: 'neon' });
    expect(model()).toEqual({ name: 'Madrid' });
    settings.set({ name: 'Lab', skin: 'neon' });
    expect(model()).toEqual({ name: 'Lab' });
  });
});
