import { Injectable, computed, inject } from '@angular/core';
import { Enrolment, PartnerRequest } from './school.model';
import { SessionService } from './session.service';
import { StudentApiService } from './student-api.service';
import { ownAnswers, ownSignal } from './own.utils';

/**
 * The student's requests to be partners in a class, shared by the ones
 * waiting for their answer on Home and their classes there.
 */
@Injectable({ providedIn: 'root' })
export class StudentPartnersService {
  private readonly api = inject(StudentApiService);
  private readonly session = inject(SessionService);
  private readonly asking = ownAnswers();
  /** How many times the requests were asked for. */
  private asked = 0;

  /** Off when the school links partners itself. */
  readonly canAsk = computed(() => this.session.school()?.partner_requests !== false);

  /** Their own, answered ones included until they hide them. */
  readonly sent = ownSignal<PartnerRequest[]>([]);
  /** Waiting for their answer. */
  readonly received = ownSignal<PartnerRequest[]>([]);
  /** They said yes; the school has to confirm it. */
  readonly accepted = ownSignal<PartnerRequest[]>([]);
  readonly loaded = ownSignal(false);

  /** The one they sent for this class and term. */
  sentFor(enrolment: Enrolment): PartnerRequest | undefined {
    return this.sent().find((r) => isFor(r, enrolment));
  }

  /** The one they said yes to for this class and term. */
  acceptedFor(enrolment: Enrolment): PartnerRequest | undefined {
    return this.accepted().find((r) => isFor(r, enrolment));
  }

  /** Only the last answer counts: one from before a change of theirs would undo it on screen. */
  async refresh(): Promise<void> {
    const mine = this.asking();
    const turn = ++this.asked;
    const res = await this.api.partnerRequests();
    if (!mine() || turn !== this.asked) return;
    this.sent.set(res.sent);
    this.received.set(res.received);
    this.accepted.set(res.accepted);
    this.loaded.set(true);
  }

  /** Never fails: Home and the profile work without them. */
  async refreshQuietly(): Promise<void> {
    try {
      await this.refresh();
    } catch {
      // Tried again the next time either page opens.
    }
  }

  async ask(classId: number, termId: number, email: string): Promise<void> {
    await this.api.askPartner({ dance_class_id: classId, term_id: termId, email });
    await this.refreshQuietly();
  }

  async answer(request: PartnerRequest, accept: boolean): Promise<void> {
    await this.api.answerPartner(request.id, accept);
    await this.refreshQuietly();
  }

  /** Takes a request back, or hides one already answered. */
  async clear(request: PartnerRequest): Promise<void> {
    await this.api.clearPartnerRequest(request.id);
    await this.refreshQuietly();
  }
}

function isFor(r: PartnerRequest, e: Enrolment): boolean {
  return r.dance_class_id === e.dance_class_id && r.term_id === e.term_id;
}
