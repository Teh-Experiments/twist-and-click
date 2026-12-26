/**
 * Where everything the end-to-end tests start listens, all on 127.0.0.1.
 * On Windows each API also takes the three ports after its own (php.mjs).
 */
export const PORTS = {
  /** The demo school most tests share: the built app and its API. */
  app: 4300,
  api: 8001,
  /** The school that installs itself from nothing (tests/fresh-school.ts). */
  freshApp: 4310,
  freshApi: 8011,
  /** The mailbox every email lands in (mail.mjs): its mail server, and where the tests read it. */
  smtp: 2526,
  mailbox: 8026,
};
