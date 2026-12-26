import { NoticeGroup } from './push.model';

/** Something the person was told, by notification or email. Kept a month. */
export interface Notice {
  id: number;
  group: NoticeGroup;
  title: string;
  body: string;
  /** A list the body leads to, as the classes a holiday cancels. */
  lines: string[];
  /** What someone at the school wrote with it. */
  note: string | null;
  /** The page of the app it is about, without the first slash. */
  path: string;
  at: string;
}

export interface NoticesList {
  data: Notice[];
  /** When they last opened the list: newer ones get a dot. */
  seen_at: string | null;
}
