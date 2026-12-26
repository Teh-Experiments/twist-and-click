/** Students enrolled with a partner, and their requests to be. */
import type { ClassSummary, DanceRole } from './enrolments.model';

/** The partner a student has in one class, now or next. */
export interface EnrolmentPartner {
  couple_id: number;
  user_id: number;
  name: string;
}

/** pending: the partner has not answered; accepted: waiting for a manager; rejected: a manager said no. */
export type PartnerRequestStatus = 'pending' | 'accepted' | 'declined' | 'rejected';

/** Of their own, also those nobody answered before the term ended. */
export type OwnRequestStatus = PartnerRequestStatus | 'expired';

/** A request as students see it. */
export interface PartnerRequest {
  id: number;
  status: OwnRequestStatus;
  dance_class_id: number;
  term_id: number;
  term: { id: number; name: string };
  class: ClassSummary;
  /** Who asks, on the ones received; null on their own. */
  from: string | null;
  partner_email: string;
}

/** The requests a student sent and those waiting for their answer or for the school's. */
export interface MyPartnerRequests {
  sent: PartnerRequest[];
  received: PartnerRequest[];
  /** They said yes; the school has not answered yet. */
  accepted: PartnerRequest[];
}

/** An open request as managers see it. */
export interface PartnerRequestToApprove {
  id: number;
  status: PartnerRequestStatus;
  student: { id: number; name: string };
  role: DanceRole | null;
  /** Null while no active student has the address. */
  partner: { id: number; name: string } | null;
  partner_email: string;
  /** Their role in the class, or the one they would be enrolled in. */
  partner_role: DanceRole | null;
  partner_in_class: boolean;
  term: { id: number; name: string };
  class: ClassSummary;
}
