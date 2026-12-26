import { chunk, plainText } from './lists.utils';

describe('lists utils', () => {
  it('cuts a list into groups', () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(chunk([], 2)).toEqual([]);
  });

  it('writes a name as people search for it', () => {
    expect(plainText(' Álvaro Núñez ')).toBe('alvaro nunez');
  });
});
