import { autoColour, disciplineTint } from './discipline-colour.utils';

describe('autoColour', () => {
  it('gives each discipline a stable colour', () => {
    expect(autoColour(1)).toBe(autoColour(1));
    expect(autoColour(1)).not.toBe(autoColour(2));
    expect(autoColour(0)).toBe(autoColour(8));
    expect(autoColour(-3)).toBe(autoColour(3));
    expect(autoColour(1)).toBe('oklch(0.66 0.14 200)');
  });
});

describe('disciplineTint', () => {
  it("uses the school's colour, or the automatic one", () => {
    expect(disciplineTint({ id: 1, colour: '#123abc' })).toBe('#123abc');
    expect(disciplineTint({ id: 1, colour: null })).toBe(autoColour(1));
    expect(disciplineTint({ id: 2 })).toBe(autoColour(2));
    expect(disciplineTint(undefined)).toBe(autoColour(0));
  });
});
