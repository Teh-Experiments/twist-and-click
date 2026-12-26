import { changesOf } from './changes.utils';

describe('changesOf', () => {
  it('keeps only what is not as it was, lists too', () => {
    const before = { name: 'Swing Lab', hours: 4, off: ['steady'], phone: null as string | null };
    expect(changesOf({ ...before, off: ['steady'] }, before)).toEqual({});
    expect(changesOf({ name: 'Swing Lab', hours: 6, off: [], phone: '600' }, before)).toEqual({
      hours: 6,
      off: [],
      phone: '600',
    });
  });
});
