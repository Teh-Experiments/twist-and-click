import { ElementRef } from '@angular/core';

/**
 * Puts the keyboard on the box or button inside a control of ours. Each one
 * calls it in its focus(), which a form uses to go to the first field with an
 * error: by itself it would try the element around, which takes no focus.
 */
export function focusInside(host: ElementRef<HTMLElement>, options?: FocusOptions): void {
  host.nativeElement.querySelector<HTMLElement>('input, button')?.focus(options);
}
