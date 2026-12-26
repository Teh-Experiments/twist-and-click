import { TestBed } from '@angular/core/testing';
import { mockDialogs, provideTestApp } from '../../../../testing/providers';
import { AwayDialogComponent } from './away-dialog/away-dialog.component';
import { AwayService } from './away.service';

describe('AwayService', () => {
  it('opens the dialog and says whether notices were sent', async () => {
    const dialogs = mockDialogs(true, undefined);
    TestBed.configureTestingModule({ providers: [provideTestApp(), dialogs.provider] });
    const away = TestBed.inject(AwayService);
    expect(await away.open()).toBe(true);
    expect(dialogs.mock.open).toHaveBeenCalledWith(AwayDialogComponent, {});
    expect(await away.open()).toBe(false);
  });
});
