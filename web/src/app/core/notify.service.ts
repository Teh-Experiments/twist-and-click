import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { toast } from '@spartan-ng/brain/sonner';
import { ValidationErrorBody } from './session.model';
import { SessionService } from './session.service';

/** Short success and error messages, shown as toasts. */
@Injectable({ providedIn: 'root' })
export class NotifyService {
  private readonly translate = inject(TranslateService);
  private readonly session = inject(SessionService);

  success(key: string, params?: Record<string, unknown>): void {
    toast.success(this.translate.instant(key, params), { duration: 4000 });
  }

  /** Done, with a button to undo it for as long as the message shows. */
  undoable(key: string, params: Record<string, unknown>, undo: () => void): void {
    const id = toast.success(this.translate.instant(key, params), {
      duration: 10_000,
      action: {
        label: this.translate.instant('common.undo'),
        onClick: () => {
          toast.dismiss(id);
          undo();
        },
      },
    });
  }

  /** Shows something worth knowing that is neither good nor bad news. */
  info(key: string): void {
    toast.info(this.translate.instant(key), { duration: 6000 });
  }

  /** An email is on its way, or would be: the public demo sends none, and says so. */
  sent(key: string): void {
    if (this.session.demo()) this.info('demo.notSent');
    else this.success(key);
  }

  /** Shows an error in words that need no translating, as the API gives them. */
  errorText(text: string): void {
    toast.error(text, { duration: 6000 });
  }

  /** Says why a call to the API failed. */
  error(err: unknown): void {
    this.errorText(errorMessage(err, this.translate));
  }

  /** Something didn't work, said in the app's own words. */
  failed(key: string): void {
    this.errorText(this.translate.instant(key));
  }
}

/** Turns an HTTP error into one readable line. */
export function errorMessage(err: unknown, translate: TranslateService): string {
  if (err instanceof HttpErrorResponse) {
    const body = err.error as ValidationErrorBody | null;
    if (err.status === 422 && body?.errors) {
      const first = Object.values(body.errors)[0]?.[0];
      if (first) return first;
    }
    if (err.status === 0) return translate.instant('errors.network');
    if (err.status === 419) return translate.instant('errors.expired');
    if (err.status === 403) {
      // The public demo says which settings it keeps closed, and a school's switched off parts say so.
      return (body?.demo_locked || body?.switched_off) && body.message
        ? body.message
        : translate.instant('errors.forbidden');
    }
    if (body?.message) return body.message;
  }
  return translate.instant('errors.unknown');
}
