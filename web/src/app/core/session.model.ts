import { ThemeMode } from './models/theme.model';

export type Role = 'manager' | 'teacher' | 'student';

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  locale: string | null;
  /** Their account is less than a month old. */
  is_new: boolean;
  /** Logs in with a code from an authenticator app after the password. */
  two_factor: boolean;
  /** Can turn it on: managers always, the rest when the school allows it. */
  two_factor_allowed: boolean;
  /** The school asks it of them and it is still off: only their profile opens. */
  two_factor_required: boolean;
}

export interface School {
  name: string;
  timezone: string;
  locale: string;
  /** The school's accent colour as #rrggbb, or null for the default violet. */
  accent_color: string | null;
  /** The school's skin (see skins.config.ts). */
  skin: string;
  /** Its styles, or null for the default look. */
  skin_css: string | null;
  /** Light, dark or as the device for everyone; null while each person picks theirs. */
  theme_lock: ThemeMode | null;
  /** Address of the school's logo, or null when it has none. */
  logo_url: string | null;
  /** Where the app's source code is, for the login page's link; null for no link. */
  source_url: string | null;
  /** ISO 4217 code of the money prices are in, such as EUR. */
  currency: string;
  /** Students earn badges, unless the school switched them off. */
  achievements: boolean;
  /** The school adds recap videos to its past classes; notes need no switch. */
  recaps: boolean;
  /** Students can ask for a partner; off, only managers link partners. */
  partner_requests: boolean;
  /** Students can look for a partner on the board. */
  bulletin_board: boolean;
  /** How to reach the school; only once logged in, and null when it gave none. */
  contact: SchoolContact | null;
  /** Emails can leave: the school has an email account. Only managers are told; null for the others. */
  mail_configured: boolean | null;
}

export interface SchoolContact {
  phone: string | null;
  email: string | null;
}

export interface SessionInfo {
  installed: boolean;
  /** A new version was uploaded and its database changes are not applied yet. */
  update_required: boolean;
  /** The public demo: the login page offers "Try as a manager / teacher / student". */
  demo?: boolean;
  user: User | null;
  school: School | null;
}

/** Shape of a Laravel validation error response (HTTP 422). */
export interface ValidationErrorBody {
  message: string;
  errors?: Record<string, string[]>;
  /** A 403 from the public demo, for a setting it keeps closed. */
  demo_locked?: boolean;
  /** A 403 for a part of the app that the school has switched off. */
  switched_off?: boolean;
}
