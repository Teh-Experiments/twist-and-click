import { HttpErrorResponse } from '@angular/common/http';
import { isGone } from './is-gone.utils';

describe('isGone', () => {
  it('tells what is gone from what could not be loaded', () => {
    expect(isGone(new HttpErrorResponse({ status: 404 }))).toBe(true);
    expect(isGone(new HttpErrorResponse({ status: 500 }))).toBe(false);
    expect(isGone(new Error('x'))).toBe(false);
  });
});
