import { ElementRef } from '@angular/core';
import { focusInside } from './focus-inside.utils';

describe('focusInside', () => {
  it('goes to the box or button of a control, if it has one', () => {
    const host = document.createElement('div');
    document.body.append(host);
    focusInside(new ElementRef(host));
    expect(document.activeElement).toBe(document.body);
    host.innerHTML = '<span></span><button>One</button><button>Two</button>';
    focusInside(new ElementRef(host));
    expect(document.activeElement?.textContent).toBe('One');
    host.remove();
  });
});
