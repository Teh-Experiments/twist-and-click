/** A limit to suggest for one kind of account, named in settings.outbox.plan.<key>. */
export interface SuggestedLimit {
  key: string;
  /** Which of the two limits the provider counts by. */
  per: 'hour' | 'day';
  emails: number;
}

/**
 * The email providers schools use most, by their outgoing server, with about
 * four fifths of what each allows: the rest is for the emails people send by
 * hand from the same account. Their limits, checked in December 2026:
 *
 * - Gmail 500 a day: https://support.google.com/mail/answer/22839
 * - Google Workspace 2,000 a day: https://knowledge.workspace.google.com/admin/gmail/gmail-sending-limits-in-google-workspace
 * - Hostinger 1,000 or 3,000 a day: https://www.hostinger.com/support/4625828-parameters-and-limits-of-hostinger-email/
 * - IONOS 50 an hour in the first week, 500 after a month: https://www.ionos.com/help/email/general-topics/what-are-the-mass-mailing-limits/
 * - OVHcloud (MX Plan) about 200 an hour: https://docs.ovhcloud.com/en/guides/web-cloud/web-hosting/email-sending-best-practices
 * - Brevo's free plan 300 a day: https://help.brevo.com/hc/en-us/articles/208580669
 */
export const MAIL_PROVIDERS: { server: RegExp; limits: SuggestedLimit[] }[] = [
  {
    server: /^smtp\.(gmail|googlemail)\.com$/,
    limits: [
      { key: 'gmail', per: 'day', emails: 400 },
      { key: 'workspace', per: 'day', emails: 1600 },
    ],
  },
  {
    server: /^smtp\.hostinger\.com$/,
    limits: [
      { key: 'hostinger_starter', per: 'day', emails: 800 },
      { key: 'hostinger', per: 'day', emails: 2400 },
    ],
  },
  {
    server: /^smtp\.(ionos\.[a-z.]+|1und1\.de)$/,
    limits: [
      { key: 'ionos_new', per: 'hour', emails: 40 },
      { key: 'ionos', per: 'hour', emails: 400 },
    ],
  },
  {
    server: /^(ssl0\.ovh\.net|smtp\.mail\.ovh\.net)$/,
    limits: [{ key: 'ovh', per: 'hour', emails: 160 }],
  },
  {
    server: /^smtp-relay\.(brevo|sendinblue)\.com$/,
    limits: [{ key: 'brevo', per: 'day', emails: 240 }],
  },
];
