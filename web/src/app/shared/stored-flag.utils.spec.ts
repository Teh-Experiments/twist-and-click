import { installKey } from '../core/install-key.utils';
import { storeFlag, storedFlag } from './stored-flag.utils';

describe('stored flags', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('are remembered until switched off', () => {
    expect(storedFlag('test')).toBe(false);
    storeFlag('test', true);
    expect(storedFlag('test')).toBe(true);
    expect(localStorage.getItem(installKey('test'))).toBe('1');
    storeFlag('test', false);
    expect(storedFlag('test')).toBe(false);
  });

  it('are off when the browser refuses storage', () => {
    const refuse = () => {
      throw new Error('refused');
    };
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(refuse);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse);
    expect(() => storeFlag('test', true)).not.toThrow();
    expect(storedFlag('test')).toBe(false);
  });
});
