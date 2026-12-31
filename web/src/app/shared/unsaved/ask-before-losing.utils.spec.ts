import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { mockDialogs, provideDialog, provideTestApp, settle } from '../../../testing/providers';
import { askBeforeLosing } from './ask-before-losing.utils';
import { UnsavedService } from './unsaved.service';

@Component({ template: '' })
class Editor {
  readonly changed = signal(false);
  constructor() {
    askBeforeLosing(this.changed);
  }
}

describe('askBeforeLosing', () => {
  function render(answers: boolean[], inDialog = true) {
    const dialogs = mockDialogs(...answers);
    const dialog = provideDialog({});
    TestBed.configureTestingModule({
      providers: [provideTestApp(), dialogs.provider, inDialog ? dialog.providers : []],
    });
    const fixture = TestBed.createComponent(Editor);
    return { fixture, open: dialogs.mock.open, ref: dialog.ref };
  }

  it('asks before the dialog is dismissed with changes', async () => {
    const { fixture, open, ref } = render([false, true]);
    ref.dismiss();
    await settle(fixture);
    expect(ref.close).toHaveBeenCalledOnce();
    expect(open).not.toHaveBeenCalled();
    fixture.componentInstance.changed.set(true);
    ref.dismiss();
    await settle(fixture);
    expect(ref.close).toHaveBeenCalledOnce();
    ref.dismiss();
    await settle(fixture);
    expect(open).toHaveBeenCalledTimes(2);
    expect(ref.close).toHaveBeenCalledTimes(2);
  });

  it('asks before a page is left, until the page is gone', async () => {
    const { fixture, open } = render([false], false);
    fixture.componentInstance.changed.set(true);
    const unsaved = TestBed.inject(UnsavedService);
    expect(await unsaved.mayLeave()).toBe(false);
    fixture.destroy();
    expect(await unsaved.mayLeave()).toBe(true);
    expect(open).toHaveBeenCalledOnce();
  });
});
