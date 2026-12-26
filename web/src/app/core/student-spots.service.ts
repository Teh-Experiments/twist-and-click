import { Injectable, inject } from '@angular/core';
import { StudentApiService } from './student-api.service';
import { AvailableSpot } from './school.model';
import { ownAnswers, ownSignal } from './own.utils';

/**
 * The open spots a student can take right now, shared by the tab badge, the
 * banner on Home and the Open spots page. Refreshed when those screens open
 * and after the student takes or gives back a spot.
 */
@Injectable({ providedIn: 'root' })
export class StudentSpotsService {
  private readonly api = inject(StudentApiService);

  private readonly asking = ownAnswers();

  readonly enabled = ownSignal(true);
  readonly available = ownSignal<AvailableSpot[]>([]);
  readonly timezone = ownSignal('UTC');

  async refresh(): Promise<void> {
    const mine = this.asking();
    try {
      const res = await this.api.spots();
      if (!mine()) return;
      this.enabled.set(res.enabled);
      this.available.set(res.enabled ? res.available : []);
      this.timezone.set(res.timezone);
    } catch {
      // The badge is a hint; the pages show their own errors.
    }
  }
}
