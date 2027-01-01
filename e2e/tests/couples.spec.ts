import { expect, Page, test } from '@playwright/test';
import { day, login, logout } from './helpers';

test('a manager approves a couple, splits it up and joins it again', async ({ page }) => {
  await login(page, 'manager');
  await page.goto('/manager/enrolments');

  // The demo has a request both students agree on.
  const request = page.getByTestId('partner-request').filter({ hasText: 'Los dos de acuerdo' });
  await expect(request).toContainText('Nerea Iglesias con Sofía Romero');
  await request.getByRole('button', { name: 'Aprobar' }).click();
  await expect(request).toBeHidden();

  await page.getByRole('button', { name: /19:00.*Lindy hop Beginners/ }).click();
  const nerea = page
    .locator('app-roster li')
    .filter({ has: page.getByRole('link', { name: 'Nerea Iglesias' }) });
  const withSofia = nerea.getByRole('button', { name: 'Con Sofía Romero' });
  await withSofia.click();
  await page.getByRole('button', { name: 'Deshacer la pareja' }).click();
  await expect(withSofia).toBeHidden();

  await nerea.getByRole('button', { name: 'Añadir pareja' }).click();
  const dialog = page.getByRole('dialog');
  // The only student who matches is picked while typing, once the list has loaded.
  const search = dialog.getByLabel('Pareja');
  await expect(async () => {
    await search.fill('');
    await search.fill('sofía');
    await expect(dialog.getByText(/Sofía Romero ·/)).toBeVisible({ timeout: 1000 });
  }).toPass();
  await dialog.getByRole('button', { name: 'Unir' }).click();
  await expect(withSofia).toBeVisible();
});

/** Logged in as a student: does the class that person asks them about still have dates in its term? */
async function hasDatesLeft(page: Page, from: string): Promise<boolean> {
  type Ask = { from: string; dance_class_id: number; term_id: number };
  type Dated = { term_id: number; starts_at: string; status: string; class: { id: number } };
  const asks = await page.request.get('/api/student/partner-requests');
  const { received } = (await asks.json()) as { received: Ask[] };
  const ask = received.find((r) => r.from === from)!;
  const dates = await page.request.get(`/api/student/sessions?from=${day(0)}&to=${day(60)}`);
  const { data } = (await dates.json()) as { data: Dated[] };
  return data
    .filter((s) => s.class.id === ask.dance_class_id && s.term_id === ask.term_id)
    .some((s) => s.status === 'scheduled' && Date.parse(s.starts_at) > Date.now());
}

test('a student asks for a partner, answers a request, and the school sees both', async ({
  page,
}) => {
  await login(page, 'student');

  // Someone asks to be their partner: they accept, and the school is next. At the
  // end of a term that class may have no dates left, and they are told so.
  const asks = page.getByTestId('partner-ask').filter({ hasText: 'Claudia Rubio' });
  const datesLeft = await hasDatesLeft(page, 'Claudia Rubio');
  await asks.getByRole('button', { name: 'Aceptar' }).click();
  if (datesLeft) await expect(asks).toBeHidden();
  else await expect(page.getByText('no le quedan fechas en este periodo')).toBeVisible();

  // They ask for one themselves, by email, in a class with dates left: at the
  // end of a term some have none, and the school no longer takes requests for them.
  await page.getByRole('navigation').first().getByRole('link', { name: 'Mis clases' }).click();
  await page
    .getByTestId('class-card')
    .filter({ has: page.getByTestId('next-date') })
    .getByRole('button', { name: 'Añadir a mi pareja' })
    .first()
    .click();
  await page.getByLabel('Su correo').fill('nobody@example.com');
  await page.getByRole('button', { name: 'Enviar petición' }).click();
  await expect(page.getByText('Se lo has pedido a nobody@example.com')).toBeVisible();

  // The manager sees both. An email no student has says so to the manager only.
  await logout(page);
  await login(page, 'manager');
  await page.goto('/manager/enrolments');
  const requests = page.getByTestId('partner-request');
  const claudia = requests.filter({ hasText: 'Claudia Rubio' });
  if (datesLeft) await expect(claudia).toContainText('Los dos de acuerdo');
  else await expect(claudia).not.toContainText('Los dos de acuerdo');
  await expect(requests.filter({ hasText: 'nobody@example.com' })).toContainText(
    'Ningún alumno activo tiene este correo',
  );
});

test('a school that links partners itself turns off asking, and answers what is left on Today', async ({
  page,
}) => {
  const choosing = async (on: boolean) => {
    await page.goto('/manager/settings');
    const toggle = page.getByRole('switch', { name: /Los alumnos pueden elegir pareja/ });
    await expect(toggle).toBeChecked({ checked: !on });
    await toggle.click();
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Cambios guardados')).toBeVisible();
  };
  await login(page, 'manager');
  await choosing(false);

  // Requests already sent are on Today, and leave it once answered.
  await page.goto('/manager');
  const requests = page.getByTestId('partner-request');
  const first = await requests.first().locator('p').first().innerText();
  await requests.first().getByRole('button', { name: 'Rechazar' }).click();
  // Both hear of it, so it asks first.
  const sure = page.getByRole('dialog');
  await expect(sure).toContainText('la escuela no ha aprobado la pareja');
  await sure.getByRole('button', { name: 'Rechazar' }).click();
  await expect(page.getByText('Petición rechazada')).toBeVisible();
  await expect(requests.filter({ hasText: first })).toBeHidden();

  await logout(page);
  await login(page, 'student');
  await page.goto('/student/classes');
  await expect(page.locator('app-class-card').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Añadir a mi pareja' })).toBeHidden();

  await logout(page);
  await login(page, 'manager');
  await choosing(true);
});
