import { TranslateService } from '@ngx-translate/core';
import { PartnerRequest } from '../../../core/school.model';
import { confirm } from '../../../shared/confirm-dialog/confirm-dialog.component';
import { DialogService } from '../../../shared/dialog.service';

/**
 * Asks whether they really change a yes to a no, which they can while the
 * school has not confirmed it: the one who asked them is told.
 */
export function confirmTakeBack(
  dialogs: DialogService,
  translate: TranslateService,
  r: PartnerRequest,
): Promise<boolean> {
  return confirm(dialogs, {
    title: 'partners.unacceptTitle',
    message: translate.instant('partners.unacceptConfirm', { name: r.from }),
    confirm: 'partners.unaccept',
    tone: 'danger',
  });
}
