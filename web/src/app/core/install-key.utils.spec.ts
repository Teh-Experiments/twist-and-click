import { installKey } from './install-key.utils';

describe('installKey', () => {
  const base = document.createElement('base');
  afterEach(() => base.remove());

  it('names the folder the app is installed in', () => {
    document.head.append(base);
    base.href = '/swing/';
    expect(installKey('account')).toBe('tc.account:/swing/');
    base.href = '/tango/';
    expect(installKey('account')).toBe('tc.account:/tango/');
  });

  it('is the same on every page of one install', () => {
    expect(installKey('push-device')).toBe(installKey('push-device'));
    expect(installKey('push-device')).not.toBe(installKey('account'));
  });
});
