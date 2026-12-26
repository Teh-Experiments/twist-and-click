import {
  MyPartnerRequests,
  PartnerRequest,
  PartnerRequestToApprove,
} from '../app/core/models/partners.model';
import { classSummary } from './fixtures';

export function partnerRequest(over: Partial<PartnerRequest> = {}): PartnerRequest {
  return {
    id: 70,
    status: 'pending',
    dance_class_id: 10,
    term_id: 7,
    term: { id: 7, name: 'Autumn' },
    class: classSummary(),
    from: null,
    partner_email: 'ben@example.com',
    ...over,
  };
}

export function myPartnerRequests(over: Partial<MyPartnerRequests> = {}): MyPartnerRequests {
  return { sent: [], received: [], accepted: [], ...over };
}

export function partnerRequestToApprove(
  over: Partial<PartnerRequestToApprove> = {},
): PartnerRequestToApprove {
  return {
    id: 71,
    status: 'accepted',
    student: { id: 20, name: 'Eva Ruiz' },
    role: 'follower',
    partner: { id: 21, name: 'Iván Sanz' },
    partner_email: 'ivan@example.com',
    partner_role: 'leader',
    partner_in_class: false,
    term: { id: 7, name: 'Autumn' },
    class: classSummary(),
    ...over,
  };
}
