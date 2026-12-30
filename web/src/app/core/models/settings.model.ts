import { BadgeFamily } from './achievements.model';
import { ThemeMode } from './theme.model';
/** School settings, the email account and what is installed. */

export interface SchoolSettings {
  school_name: string;
  timezone: string;
  locale: string;
  /** Shown to students and teachers, so they can reach the school. */
  contact_phone?: string | null;
  contact_email?: string | null;
  /** Hours before a class by which an absence notice counts as in time (2 to 24). */
  absence_notice_hours: number;
  /** Most absences a student may report in one term; null for no limit. */
  max_absences_per_term?: number | null;
  /** Days after the missed class a recovery can be used; null when they never expire. */
  recovery_days?: number | null;
  open_spots_enabled: boolean;
  /** How many leaders or followers must be missing for the spots to be offered: 1 unless the school says more. */
  open_spots_from?: number;
  /** Students can ask for a partner; off, only managers link partners. */
  partner_requests_enabled?: boolean;
  /** Students can put themselves on the waiting list of a full class; off, only managers do. */
  waitlist_join_enabled?: boolean;
  /** Students can look for someone to enrol or practise with on the bulletin board. */
  bulletin_board_enabled?: boolean;
  /** People can get notifications on their phones; off, all their news goes by email. */
  push_enabled?: boolean;
  /** How many have notifications on somewhere, of those who answered their invitation. */
  push_people?: { on: number; of: number };
  /** ISO 4217 code of the money prices are in, such as EUR. */
  currency?: string;
  /** The school's accent colour as #rrggbb; empty for the default violet. */
  accent_color?: string | null;
  /** The school's skin: its colours, fonts and corners (see skin.model.ts). */
  skin?: string;
  /** Light, dark or as the device for everyone; null while each person picks theirs. */
  theme_lock?: ThemeMode | null;
  /** Where the logo is served from, when there is one (read only). */
  logo_url?: string | null;
  /** A new logo as a PNG/JPEG/WebP data URL, or null to remove it. Leave out to keep it. */
  logo?: string | null;
  /** Students earn badges; off hides everything about achievements. */
  achievements_enabled?: boolean;
  /** Families of badges switched off; the rest stay on. */
  achievement_families_off?: BadgeFamily[] | null;
  /** Teachers and managers can add a recap video to a past class. */
  recaps_enabled?: boolean;
  /** Days a recap stays after the class: 30, 60, 90 or 180, or null for no last day. */
  recap_days?: number | null;
  /** Megabytes all the recaps together may take. */
  recap_space_mb?: number;
  /** Students can turn on two-step login in their profile; managers always can. */
  two_factor_students?: boolean;
  /** Teachers can too. */
  two_factor_teachers?: boolean;
  /** Managers must: one without it only reaches their profile until it is on. */
  two_factor_managers?: boolean;
  /** Years after which the data of students who left is deleted by itself; null for never. */
  erase_former_after_years?: number | null;
}

/** The school's email account (SMTP) as set in Settings > System. */
export interface MailAccount {
  mail_host: string | null;
  mail_port: number | null;
  mail_username: string | null;
  /** Only sent when changing it; never returned. */
  mail_password?: string | null;
  mail_from_address: string | null;
  mail_from_name: string | null;
  /** At most this many emails an hour; the rest wait in the outbox. */
  mail_hourly_limit?: number;
  /** The same for any 24 hours; null for no daily limit. */
  mail_daily_limit?: number | null;
  /** The manager's own password: needed to save, never returned. */
  current_password?: string;
}

/** One line of Settings > System > Activity (newest first). */
export interface ActivityEvent {
  id: number;
  at: string;
  /** login, login_failed, backup_downloaded, mail_changed… (settings.activity.action.*). */
  action: string;
  /** The account's name as it was then; null when not signed in. */
  user: string | null;
  detail: string | null;
  ip: string | null;
}

/** A copy of the database kept on the server (one is saved every day and before every update). */
export interface Backup {
  name: string;
  /** Bytes. */
  size: number;
  /** daily, update, manual or restore (saved just before putting another copy back). */
  reason: string;
  created_at: string;
}

/** How one check of Settings > System > Health went; unknown = could not be checked here. */
export type HealthState = 'ok' | 'warn' | 'fail' | 'unknown';

/** One check: https, debug, env_private, cron, mail, sender, writable, own_files, copies, disk, php, zip, sodium, two_factor, recaps or push. */
export interface HealthCheck {
  key: string;
  state: HealthState;
  /** What the check found, for its sentence (dates as ISO strings, free space in bytes). */
  detail: {
    url?: string;
    last_run?: string | null;
    tested_at?: string | null;
    folders?: string[];
    /** Secret files that other accounts of the hosting can read. */
    files?: string[];
    /** When the newest copy of the database was saved, and when one was last downloaded. */
    last_copy?: string | null;
    last_download?: string | null;
    free?: number;
    /** Space the recap videos take and may take, in bytes. */
    used?: number;
    limit?: number;
    /** Services that take notifications to phones and the hosting doesn't let through. */
    services?: string[];
    /** Active managers without two-step login. */
    managers?: string[];
    /** The domain emails come from, and which of its SPF and DKIM records were found. */
    domain?: string;
    found?:
      | 'both'
      | 'provider'
      | 'only_spf'
      | 'only_dkim'
      | 'none'
      | 'two_spf'
      | 'borrowed'
      | 'no_answer';
    version?: string;
    support_ends?: string | null;
  } | null;
}

export interface Health {
  checks: HealthCheck[];
  checked_at: string;
}

export type OutboxStatus = 'waiting' | 'sent' | 'failed' | 'expired';

/** One email in the outbox, for the list in Settings > Email. */
export interface OutboxMessage {
  id: number;
  /** invitation, cancellation, open_spot… */
  kind: string;
  subject: string;
  to: { name: string; email: string } | null;
  status: OutboxStatus;
  attempts: number;
  error: string | null;
  created_at: string;
  sent_at: string | null;
}

/** The outbox: what waits, what failed, and the latest emails. */
export interface OutboxList {
  counts: { waiting: number; failed: number; expired: number; sent_today: number };
  hourly_limit: number;
  daily_limit: number | null;
  /** How many more can go out now, by both limits. */
  room: number;
  /** When it tries again after the provider said its own limit is reached; null when not paused. */
  paused_until: string | null;
  messages: OutboxMessage[];
}

/** Settings > System: what is installed and whether something needs attention. */
export interface SystemInfo {
  version: string;
  /** The daily "new version" check: possible in this install, allowed by the school, and what it found. */
  updates: {
    available: boolean;
    enabled: boolean;
    newer: {
      version: string;
      url: string | null;
      notes: string | null;
      /** The PHP it asks for, when the server's is older: that comes first. */
      needs_php: string | null;
    } | null;
  };
  /** The "Source code" link (null: none), and the school's own address when it changed the code. */
  source: { url: string | null; own: string | null };
  php: string | null;
  database: { driver: string; version: string | null; pending_migrations: string[] };
  mail: {
    mailer: string;
    configured: boolean;
    from: string | null;
    /** "app": the account saved in Settings; "file": the MAIL_ values of api/.env. */
    source: 'app' | 'file';
    account: MailAccount & { has_password: boolean };
  };
  demo_data: boolean;
  /** The school's own students who are in the example's classes or terms: they lose those enrolments with it. */
  demo_own_students: number;
  /** The "Force HTTPS" switch: on, whether the app can write its .htaccess, and whether this page uses https. */
  https: { enabled: boolean; available: boolean; secure: boolean };
  /** When the hosting's scheduled task last ran (it sends open spot emails on time). */
  cron: { last_run: string | null };
}
