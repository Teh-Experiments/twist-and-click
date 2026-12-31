import { Dialog } from '@angular/cdk/dialog';
import { Location } from '@angular/common';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { BrnDialogRef } from '@spartan-ng/brain/dialog';
import { mockDialogs, provideTestApp } from '../../../testing/providers';
import { UnsavedService } from './unsaved.service';

@Component({ template: '' })
class Page {}

describe('UnsavedService', () => {
  function setup(...answers: boolean[]) {
    const dialogs = mockDialogs(...answers);
    TestBed.configureTestingModule({
      providers: [
        provideTestApp(),
        provideRouter([
          { path: 'one', component: Page },
          { path: 'two', component: Page },
        ]),
        dialogs.provider,
      ],
    });
    return { unsaved: TestBed.inject(UnsavedService), open: dialogs.mock.open };
  }

  it('asks nothing when nothing has changed, or it is watched no more', async () => {
    const { unsaved, open } = setup();
    unsaved.watch(() => false, null);
    const stop = unsaved.watch(() => true, null);
    stop();
    expect(await unsaved.mayLeave()).toBe(true);
    expect(open).not.toHaveBeenCalled();
  });

  it('asks before changes are lost, and does as it is told', async () => {
    const { unsaved, open } = setup(false, true);
    unsaved.watch(() => true, null);
    expect(await unsaved.mayLeave()).toBe(false);
    expect(await unsaved.mayLeave()).toBe(true);
    expect(open.mock.calls[0][1]).toMatchObject({
      title: 'unsaved.title',
      dismiss: 'unsaved.stay',
      tone: 'danger',
    });
  });

  it('closing a dialog asks only about what is in it; leaving the page, about all', async () => {
    const { unsaved, open } = setup(true);
    const [mine, other] = [{}, {}] as BrnDialogRef[];
    unsaved.watch(() => true, mine);
    expect(await unsaved.mayLeave(other)).toBe(true);
    expect(open).not.toHaveBeenCalled();
    await unsaved.mayLeave();
    expect(open).toHaveBeenCalledOnce();
  });

  it('closes the dialogs once Back has left the page, not on any other way', async () => {
    const { unsaved } = setup();
    const closed = vi.spyOn(TestBed.inject(Dialog), 'closeAll');
    unsaved.start();
    const router = TestBed.inject(Router);
    router.initialNavigation();
    await router.navigateByUrl('/one');
    await router.navigateByUrl('/two');
    expect(closed).not.toHaveBeenCalled();
    TestBed.inject(Location).back();
    await vi.waitFor(() => expect(router.url).toBe('/one'));
    expect(closed).toHaveBeenCalledOnce();
  });

  it('asks once when Back is pressed again with the question on screen', async () => {
    const { unsaved, open } = setup();
    let answer!: (yes: boolean) => void;
    open.mockImplementationOnce(() => new Promise((done) => (answer = done)));
    unsaved.watch(() => true, null);
    const both = [unsaved.mayLeave(), unsaved.mayLeave()];
    answer(true);
    expect(await Promise.all(both)).toEqual([true, true]);
    expect(open).toHaveBeenCalledOnce();
  });

  it('leaves a dialog with changes open when Back only changes the tab', async () => {
    const { unsaved } = setup();
    const closed = vi.spyOn(TestBed.inject(Dialog), 'closeAll');
    unsaved.start();
    const router = TestBed.inject(Router);
    router.initialNavigation();
    await router.navigateByUrl('/one?tab=a');
    await router.navigateByUrl('/one?tab=b');
    const stop = unsaved.watch(() => true, {} as BrnDialogRef);
    TestBed.inject(Location).back();
    await vi.waitFor(() => expect(router.url).toBe('/one?tab=a'));
    expect(closed).not.toHaveBeenCalled();
    stop();
    await router.navigateByUrl('/one?tab=b');
    TestBed.inject(Location).back();
    await vi.waitFor(() => expect(router.url).toBe('/one?tab=a'));
    expect(closed).toHaveBeenCalledOnce();
  });
});
