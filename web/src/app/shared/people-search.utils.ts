import { plainText } from './lists.utils';

/** What a list says about a person, as far as looking for them goes. */
export interface Findable {
  name: string;
  email: string;
  phone: string | null;
}

/** The people whose name, email or phone has what was typed, accents and capitals aside. Everyone for nothing. */
export function searchPeople<T extends Findable>(people: readonly T[], typed: string): T[] {
  const q = plainText(typed);
  return people.filter((p) => plainText(`${p.name}\n${p.email}\n${p.phone ?? ''}`).includes(q));
}
