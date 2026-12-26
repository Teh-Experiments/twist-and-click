import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { BrnDialogRef } from '@spartan-ng/brain/dialog';
import { dialogHeld, holdDialog } from './hlm-dialog-hold.utils';
import { HlmDialogService } from './hlm-dialog.service';

@Component({ selector: 'test-dialog-body', template: 'Hello' })
class Body {}

const open = (disableClose?: boolean) =>
  TestBed.inject(HlmDialogService).open(Body, { disableClose }) as BrnDialogRef<never>;

describe('holdDialog', () => {
  it('keeps one dialog open until it is let go', () => {
    const [one, other] = [open(), open()];
    holdDialog(one, true);
    expect([dialogHeld(one)(), dialogHeld(other)()]).toEqual([true, false]);
    expect(one.dismiss('escape')).toBe(false);
    expect(other.dismiss('escape')).toBe(true);
    holdDialog(one, false);
    expect(dialogHeld(one)()).toBe(false);
    expect(one.dismiss('escape')).toBe(true);
  });

  it('does not let go of one that never closes that way', () => {
    const ref = open(true);
    holdDialog(ref, true);
    holdDialog(ref, false);
    expect(ref.dismiss('escape')).toBe(false);
    ref.close();
  });
});
