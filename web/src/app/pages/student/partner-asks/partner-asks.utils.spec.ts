import { TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';
import { partnerRequest } from '../../../../testing/partners.fixtures';
import { mockDialogs, provideTestApp } from '../../../../testing/providers';
import { PartnerAnswersService } from './partner-answers.service';

describe('PartnerAnswersService', () => {
  it('names who will be told before a yes becomes a no', async () => {
    const dialogs = mockDialogs(true, undefined);
    TestBed.configureTestingModule({ providers: [provideTestApp(), dialogs.provider] });
    TestBed.inject(TranslateService).setTranslation('es', {
      partners: { unacceptConfirm: 'No to {{name}}' },
    });
    const answers = TestBed.inject(PartnerAnswersService);
    expect(await answers.sure(partnerRequest({ from: 'Ana' }))).toBe(true);
    expect(dialogs.mock.open.mock.calls[0][1]).toMatchObject({ message: 'No to Ana' });
    expect(await answers.sure(partnerRequest({ from: 'Ana' }))).toBe(false);
  });
});
