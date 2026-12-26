/** Notifications on phones and computers (Web Push). */

/** A browser where the person turned them on. */
export interface PushDevice {
  id: number;
  /** "Chrome · Android". */
  name: string;
  added_at: string | null;
}

/** How someone is told about one kind of news. */
export interface NoticeWays {
  push: boolean;
  email: boolean;
}

/** The kinds of news people choose for (App\Enums\NoticeGroup in the API). */
export type NoticeGroup = 'classes' | 'spots' | 'partner' | 'events' | 'reminders' | 'teachers';

export interface NoticeChoice extends NoticeWays {
  group: NoticeGroup;
  /** Whether they can choose not to be told at all. */
  can_be_off: boolean;
}

export interface PushStatus {
  /** The school sends them; never in the public demo. */
  enabled: boolean;
  /** The school's public key, which the browser asks for. */
  key: string | null;
  devices: PushDevice[];
  /** Devices whose address stopped working: a browser that finds itself here gives its new one. */
  gone: number[];
  /** One for each kind of news their role gets. */
  choices: NoticeChoice[];
}

/** What the browser gives to reach it: only the school's server can write to it. */
export interface PushAddress {
  endpoint: string;
  public_key: string;
  auth_token: string;
}

/**
 * What this browser can do: show them, only once the app is on the home
 * screen (iPhone and iPad), or not at all.
 */
export type PushSupport = 'ready' | 'install' | 'none';

/** How notifications are in this browser. */
export type PushHere = 'on' | 'off' | 'blocked' | 'install' | 'none';
