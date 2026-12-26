import { storeFlag, storedFlag } from './stored-flag.utils';

describe('stored flags', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('are remembered until switched off', () => {
    expect(storedFlag('tc.test')).toBe(false);
    storeFlag('tc.test', true);
    expect(storedFlag('tc.test')).toBe(true);
    storeFlag('tc.test', false);
    expect(storedFlag('tc.test')).toBe(false);
  });

  it('are off when the browser refuses storage', () => {
    const refuse = () => {
      throw new Error('refused');
    };
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(refuse);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse);
    expect(() => storeFlag('tc.test', true)).not.toThrow();
    expect(storedFlag('tc.test')).toBe(false);
  });
});
