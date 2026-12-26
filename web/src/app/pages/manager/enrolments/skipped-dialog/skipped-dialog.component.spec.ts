import { TestBed } from '@angular/core/testing';
import {
  clickButton,
  mockDialogs,
  provideDialog,
  provideTestApp,
  textOf,
} from '../../../../../testing/providers';
import { DialogService } from '../../../../shared/dialog.service';
import { SkippedDialogComponent, showSkipped } from './skipped-dialog.component';

describe('SkippedDialogComponent', () => {
  const skipped = [{ name: 'Ana', class: 'Balboa Beginners', reason: 'Another class at 19:00.' }];

  it('says who was left out of which class and why', () => {
    const dialog = provideDialog({ skipped });
    TestBed.configureTestingModule({
      imports: [SkippedDialogComponent],
      providers: [provideTestApp(), dialog.providers],
    });
    const fixture = TestBed.createComponent(SkippedDialogComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(textOf(el)).toContain('enrolments.skipped.title.one');
    expect(textOf(el)).toContain('Ana · Balboa Beginners');
    expect(textOf(el)).toContain('Another class at 19:00.');
    clickButton(el, 'common.close');
    expect(dialog.ref.close).toHaveBeenCalled();
  });

  it('opens only when someone was left out', async () => {
    const dialogs = mockDialogs();
    await showSkipped(dialogs.mock as unknown as DialogService, []);
    expect(dialogs.mock.open).not.toHaveBeenCalled();
    await showSkipped(dialogs.mock as unknown as DialogService, skipped);
    expect(dialogs.mock.open).toHaveBeenCalledWith(SkippedDialogComponent, { skipped }, 'md');
  });
});
