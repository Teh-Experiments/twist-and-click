import { Injectable, inject } from '@angular/core';
import { StudentApiService } from './student-api.service';
import { AvailableSpot } from './school.model';
import { ownAnswers, ownSignal } from './own.utils';

/**
 * The open spots a student can take right now, shared by the tab badge, the
 * banner on Home and the Open spots page, and asked again after they take or
 * give back one.
 */
@Injectable({ providedIn: 'root' })
export class StudentSpotsService {
  private readonly api = inject(StudentApiService);
  private readonly asking = ownAnswers();

  readonly available = ownSignal<AvailableSpot[]>([]);

  /** Asks again, and gives the whole answer to the page that shows it all. */
  async refresh() {
    const mine = this.asking();
    const answer = await this.api.spots();
    if (mine()) this.available.set(answer.enabled ? answer.available : []);
    return answer;
  }

  /** For the badge and the banner, which are hints: never fails. */
  async refreshQuietly(): Promise<void> {
    try {
      await this.refresh();
    } catch {
      // The Open spots page shows its own error.
    }
  }
}
