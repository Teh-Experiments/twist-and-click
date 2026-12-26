import { Component, inject, input } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { LanguageService } from '../../../core/language.service';
import { SessionService } from '../../../core/session.service';
import { SchoolLogoComponent } from '../../../shared/ui/school-logo/school-logo.component';

/**
 * Frame of the sign-in and password pages: the school's logo and name on a
 * dark stage band, with the form card overlapping it and the languages, with their flags, under it. Content marked
 * `authFooter` goes at the bottom of the page.
 */
@Component({
  selector: 'app-auth-card',
  imports: [NgIcon, SchoolLogoComponent, TranslatePipe],
  host: {
    class: 'relative isolate flex min-h-dvh flex-col items-center justify-center px-4 py-10',
  },
  templateUrl: './auth-card.component.html',
  styleUrl: './auth-card.component.scss',
})
export class AuthCardComponent {
  protected readonly language = inject(LanguageService);
  protected readonly session = inject(SessionService);
  readonly title = input.required<string>();
  readonly subtitle = input<string | null>();
}
