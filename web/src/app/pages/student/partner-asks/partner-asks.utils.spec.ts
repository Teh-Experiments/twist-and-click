import { TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';
import { DialogService } from '../../../shared/dialog.service';
import { partnerRequest } from '../../../../testing/partners.fixtures';
import { mockDialogs, provideTestApp } from '../../../../testing/providers';
import { confirmTakeBack } from './partner-asks.utils';

describe('confirmTakeBack', () => {
  it('names who will be told before a yes becomes a no', async () => {
    const dialogs = mockDialogs(true, undefined);
    TestBed.configureTestingModule({ providers: [provideTestApp(), dialogs.provider] });
    TestBed.inject(TranslateService).setTranslation('es', {
      partners: { unacceptConfirm: 'No to {{name}}' },
    });
    const sure = () =>
      confirmTakeBack(
        TestBed.inject(DialogService),
        TestBed.inject(TranslateService),
        partnerRequest({ from: 'Ana' }),
      );
    expect(await sure()).toBe(true);
    expect(dialogs.mock.open.mock.calls[0][1]).toMatchObject({ message: 'No to Ana' });
    expect(await sure()).toBe(false);
  });
});
