/** Manager accounts and student imports. */

/** A manager account, in Settings > Managers. */
export interface Manager {
  id: number;
  name: string;
  email: string;
  active: boolean;
  invitation_pending: boolean;
  /** No invitation has reached them, so they cannot log in yet. */
  never_invited: boolean;
  /** The logged-in manager, who cannot deactivate themselves. */
  is_me: boolean;
}

/** A row of a spreadsheet to import as a student. */
export interface ImportRow {
  name: string;
  email: string;
  phone: string | null;
}

/** What an import did: who was created, and which rows were skipped and why. */
export interface ImportResult {
  created: number[];
  skipped: { row: number; email: string; reason: 'invalid' | 'exists' | 'duplicate' }[];
}
