import { addErrorPlace, hasErrorPlace } from './error-places.utils';

describe('error places', () => {
  it('knows a field has one until the last of them goes', () => {
    const field = {};
    expect(hasErrorPlace(field)).toBe(false);
    const first = addErrorPlace(field);
    const second = addErrorPlace(field);
    first();
    expect(hasErrorPlace(field)).toBe(true);
    second();
    expect(hasErrorPlace(field)).toBe(false);
  });
});
