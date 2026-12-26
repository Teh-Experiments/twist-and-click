import { Browser, Page, expect, test } from '@playwright/test';
import { FreshSchool } from './fresh-school';

/** The public demo, in a copy of the app of its own: the other tests' school is an ordinary one. */
const demo = new FreshSchool(true);

test.beforeAll(() => demo.start());
test.afterAll(() => demo.stop());

/** Someone with a browser of their own, on the demo's login page. */
async function visitor(browser: Browser): Promise<Page> {
  const context = await browser.newContext({ baseURL: demo.url, locale: 'es-ES' });
  const page = await context.newPage();
  await page.goto('/');
  return page;
}

/** From the menu: the browser keeps its cookies, and with them the copy. */
async function logout(page: Page, account: string): Promise<void> {
  await page.getByRole('button', { name: `${account}@demo.example` }).click();
  await page.getByRole('menuitem', { name: 'Cerrar sesión' }).click();
  await page.waitForURL('**/login');
}

async function addRoom(page: Page, name: string): Promise<void> {
  await page.goto('/manager/setup?tab=rooms');
  await page.getByRole('button', { name: 'Nueva sala' }).click();
  await page.getByRole('dialog').getByLabel('Nombre').fill(name);
  await page.getByRole('dialog').getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
}

test('each visitor changes a school that nobody else sees, and keeps it in every role', async ({
  browser,
}) => {
  const ana = await visitor(browser);
  const ben = await visitor(browser);
  await ana.getByRole('button', { name: 'Probar como gestor' }).click();
  await ana.waitForURL('**/manager');
  await ben.getByRole('button', { name: 'Probar como gestor' }).click();
  await ben.waitForURL('**/manager');

  await addRoom(ana, 'Sala de Ana');
  await expect(ana.getByText('Sala de Ana')).toBeVisible();
  await ben.goto('/manager/setup?tab=rooms');
  await expect(ben.getByRole('button', { name: 'Nueva sala' })).toBeVisible();
  await expect(ben.getByText('Sala de Ana')).toHaveCount(0);

  await logout(ana, 'manager');
  await ana.getByRole('button', { name: 'Probar como alumno' }).click();
  await ana.waitForURL('**/student');
  await logout(ana, 'student');
  await ana.getByRole('button', { name: 'Probar como gestor' }).click();
  await ana.waitForURL('**/manager');
  await ana.goto('/manager/setup?tab=rooms');
  await expect(ana.getByText('Sala de Ana')).toBeVisible();
});

test('the demo adds nobody, takes no files and keeps its email account', async ({ browser }) => {
  const page = await visitor(browser);
  await page.getByRole('button', { name: 'Probar como gestor' }).click();
  await page.waitForURL('**/manager');

  await page.goto('/manager/students');
  await page.getByRole('button', { name: 'Nuevo alumno' }).click();
  await expect(page.getByText('En la demo no se pueden añadir alumnos')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.goto('/manager/settings?section=email');
  await expect(page.getByText('En la demo no se puede cambiar la cuenta de correo')).toBeVisible();
  await expect(page.getByLabel('Servidor de correo saliente (SMTP)')).toBeDisabled();

  await page.goto('/manager/settings?section=appearance');
  await expect(page.getByText('En la demo no se pueden subir archivos').first()).toBeVisible();
});
