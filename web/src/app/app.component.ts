import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { HlmToaster } from '@spartan-ng/helm/sonner';
import { SessionService } from './core/session.service';
import { LoadFailedComponent } from './shared/ui/load-failed/load-failed.component';

/**
 * The page asked for, or, when the app opened without a connection, a button
 * to try again: whoever is logged in must not find the login page.
 */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, HlmToaster, LoadFailedComponent, TranslatePipe],
  host: { '(window:online)': 'online()' },
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class AppComponent {
  protected readonly session = inject(SessionService);

  protected online(): void {
    if (this.session.unknown()) void this.again();
  }

  /** Loads the page again only once the school answers: without a connection it would leave the app. */
  protected async again(): Promise<void> {
    try {
      await this.session.load();
    } catch (err) {
      this.session.unknown.set(err);
      return;
    }
    this.reload();
  }

  protected reload(): void {
    location.reload();
  }
}
