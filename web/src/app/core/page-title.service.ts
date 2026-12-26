import { Injectable, effect, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { of, switchMap } from 'rxjs';
import { SessionService } from './session.service';

/** Before a school is installed. */
const APP = 'Twist and Click';

/**
 * The name of the browser's tab: the page and the school. A route's `title` is
 * a translation key. It follows a change of language or of the school's name.
 */
@Injectable({ providedIn: 'root' })
export class PageTitleService extends TitleStrategy {
  private readonly title = inject(Title);
  private readonly translate = inject(TranslateService);
  private readonly session = inject(SessionService);
  private readonly key = signal<string | undefined>(undefined);
  private readonly page = toSignal(
    toObservable(this.key).pipe(
      switchMap((key) => (key ? this.translate.stream(key) : of(undefined))),
    ),
  );

  constructor() {
    super();
    effect(() => {
      const school = this.session.school()?.name || APP;
      this.title.setTitle(this.page() ? `${this.page()} · ${school}` : school);
    });
  }

  override updateTitle(page: RouterStateSnapshot): void {
    this.key.set(this.buildTitle(page));
  }
}
