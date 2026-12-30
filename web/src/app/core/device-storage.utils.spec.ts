import { keepHere, readKept } from './device-storage.utils';

describe('device storage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('keeps something until it is forgotten, on the device or for the tab', () => {
    expect(readKept('x')).toBeNull();
    keepHere('x', 'device');
    keepHere('x', 'tab', 'sessionStorage');
    expect([readKept('x'), readKept('x', 'sessionStorage')]).toEqual(['device', 'tab']);
    keepHere('x', null);
    expect([readKept('x'), readKept('x', 'sessionStorage')]).toEqual([null, 'tab']);
  });

  it('goes on with nothing when the browser refuses even to be asked', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('The operation is insecure.', 'SecurityError');
    });
    expect(() => keepHere('x', '1')).not.toThrow();
    expect(readKept('x')).toBeNull();
  });
});
