import { expect, Locator, Page, test } from '@playwright/test';

/** The demo accounts made by the seeder (api/database/seeders/DatabaseSeeder.php). */
export const DEMO = {
  manager: { email: 'manager@example.com', password: 'password' },
  teacher: { email: 'teacher@example.com', password: 'password' },
  student: { email: 'student@example.com', password: 'password' },
};

/** Logs in through the login page and waits for the role's home. */
export async function login(page: Page, role: keyof typeof DEMO): Promise<void> {
  await loginAs(page, DEMO[role], role);
}

/**
 * Forgets who is logged in. The screen is left first: an answer still on its
 * way to it would bring the session cookie back.
 */
export async function logout(page: Page): Promise<void> {
  await page.goto('about:blank');
  await page.context().clearCookies();
}

/** A name nobody else in the demo school has, so reruns do not collide. */
export function unique(prefix: string): string {
  return `${prefix} ${Date.now().toString(36)}`;
}

/**
 * Picks an option of an <app-select> (found by its label, for example): opens
 * its list and clicks the option with that text, or the one at that place.
 */
export async function choose(page: Page, select: Locator, option: string | number): Promise<void> {
  const list = page.getByRole('listbox');
  // The list opened before may still be closing.
  await expect(list).toHaveCount(0);
  await select.click();
  const item =
    typeof option === 'number'
      ? list.getByRole('option').nth(option)
      : list.getByRole('option', { name: option, exact: true });
  await item.click();
  await expect(list).toBeHidden();
}

/** Logs in with an account the demo did not come with, and waits for the role's home. */
export async function loginAs(
  page: Page,
  account: { email: string; password: string },
  role: keyof typeof DEMO,
): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('Correo electrónico').fill(account.email);
  await page.getByLabel('Contraseña', { exact: true }).fill(account.password);
  const press = async () => {
    const answer = page.waitForResponse('**/api/auth/login');
    await page.getByRole('button', { name: 'Entrar' }).click();
    return answer;
  };
  const answer = await press();
  // The app takes 30 logins a minute from one address, and every test comes from
  // the same one: on a fast computer they can pass that, and wait as it asks.
  if (answer.status() === 429) {
    const wait = (Number(answer.headers()['retry-after']) + 1) * 1000;
    test.info().setTimeout(test.info().timeout + wait);
    await page.waitForTimeout(wait);
    await press();
  }
  await expect(page).toHaveURL(new RegExp(`/${role}`));
}

/** Chooses a password on the page an emailed link opens. */
export async function choosePassword(page: Page, password: string): Promise<void> {
  await page.getByLabel('Contraseña nueva').fill(password);
  await page.getByLabel('Repite la contraseña').fill(password);
  await page.getByRole('button', { name: 'Guardar contraseña' }).click();
}

/** Logged in as a manager: adds a student, who gets an invitation, and stays on their page. */
export async function addStudent(page: Page, name: string, email: string): Promise<void> {
  await page.goto('/manager/students');
  await page.getByRole('button', { name: 'Nuevo alumno' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Nombre').fill(name);
  await dialog.getByLabel('Correo electrónico').fill(email);
  await dialog.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('heading', { name })).toBeVisible();
}

/** The day that many days from today at the example school, in Madrid, as 2026-12-31. */
export function day(n: number): string {
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Madrid' }).format(new Date());
  return new Date(Date.parse(today) + n * 86_400_000).toISOString().slice(0, 10);
}

/** Logged in as a manager: the term that holds today at the school. */
export async function currentTerm(page: Page): Promise<{ id: number; name: string }> {
  const terms: { id: number; name: string; starts_on: string; ends_on: string }[] = await (
    await page.request.get('/api/manager/terms')
  ).json();
  const term = terms.find((t) => t.starts_on <= day(0) && day(0) <= t.ends_on);
  expect(term, 'a term holds today').toBeDefined();
  return term!;
}

/** Logged in: a change made straight in the API, for what a test needs to find in place. */
export async function send<T>(
  page: Page,
  method: 'POST' | 'PUT',
  path: string,
  data: object,
): Promise<T> {
  const token = (await page.context().cookies()).find((c) => c.name === 'XSRF-TOKEN')!;
  const res = await page.request.fetch(`/api/manager/${path}`, {
    method,
    headers: { 'X-XSRF-TOKEN': decodeURIComponent(token.value), Accept: 'application/json' },
    data,
  });
  expect(res.ok(), `${method} ${path}: ${res.status()}`).toBe(true);
  return (await res.json()) as T;
}

/**
 * Logged in as a manager: a new student who is in that class for the whole of
 * those terms, for the tests that need someone the example school only has on
 * some days of the year.
 */
export async function addToClass(
  page: Page,
  name: string,
  classId: number,
  terms: number[],
): Promise<number> {
  const email = `${Date.now().toString(36)}@example.com`;
  const { data } = await send<{ data: { id: number } }>(page, 'POST', 'students', {
    name,
    email,
    invite: false,
  });
  for (const term_id of terms) {
    const enrolment = { user_id: data.id, dance_class_id: classId, term_id, role: 'leader' };
    await send(page, 'POST', 'enrolments', { ...enrolment, starts_on: null });
  }
  return data.id;
}
