import { Injectable, inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { PartnerRequest } from '../../../core/school.model';
import { confirm } from '../../../shared/confirm-dialog/confirm-dialog.component';
import { DialogService } from '../../../shared/dialog.service';

/** The student changes a yes to a no, while the school has not confirmed it. */
@Injectable({ providedIn: 'root' })
export class PartnerAnswersService {
  private readonly dialogs = inject(DialogService);
  private readonly translate = inject(TranslateService);

  /** Asks first: the one who asked is told. */
  sure(r: PartnerRequest): Promise<boolean> {
    return confirm(this.dialogs, {
      title: 'partners.unacceptTitle',
      message: this.translate.instant('partners.unacceptConfirm', { name: r.from }),
      confirm: 'partners.unaccept',
      tone: 'danger',
    });
  }
}
