import { expect } from '@playwright/test';
import { PORTS } from '../ports';

interface Email {
  to: string[];
  source: string;
}

/** The text of an email as it was written: long lines joined again, =C3=B1 back to ñ. */
function readable(source: string): string {
  const bytes = source
    .replace(/=\r?\n/g, '')
    .replace(/=([0-9A-F]{2})/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)));
  return Buffer.from(bytes, 'latin1').toString('utf8');
}

/** The emails someone has got so far, oldest first. */
export async function emailsTo(address: string): Promise<string[]> {
  const answer = await fetch(`http://127.0.0.1:${PORTS.mailbox}`);
  const all = (await answer.json()) as Email[];
  return all.filter((e) => e.to.includes(address.toLowerCase())).map((e) => readable(e.source));
}

/**
 * The link to choose a password in the newest email to someone, once they have
 * that many: an invitation, or the way back in for a forgotten one.
 */
export async function passwordLink(address: string, emails = 1): Promise<string> {
  await expect
    .poll(async () => (await emailsTo(address)).length, { timeout: 15_000 })
    .toBeGreaterThanOrEqual(emails);
  const text = (await emailsTo(address)).at(-1)!;
  const link = /http:\/\/127\.0\.0\.1:\d+\/reset-password\?[^\s"<>)\]]+/.exec(text);
  expect(link, text).not.toBeNull();
  return link![0].replaceAll('&amp;', '&');
}
