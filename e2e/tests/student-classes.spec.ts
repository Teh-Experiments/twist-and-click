import { expect, test } from '@playwright/test';
import { choose, login } from './helpers';

test("a manager changes a class's role and dates on the student's page", async ({ page }) => {
  await login(page, 'manager');
  await page.goto('/manager/enrolments');
  await page.getByRole('button', { name: /19:00.*Balboa Beginners/ }).click();
  const alone = { hasNot: page.getByTestId('partner') };
  await page.locator('app-roster li').filter(alone).first().getByRole('link').click();
  await expect(page).toHaveURL(/\/manager\/students\/\d+/);

  // A class they are in without a partner: the other role, from the next class on.
  const classes = page.getByTestId('student-class').filter(alone);
  const role = classes.getByRole('combobox', { name: 'Rol' }).first();
  const before = (await role.textContent())!.trim();
  const other = before === 'Leader' ? 'Follower' : 'Leader';
  const roles = page.getByRole('combobox', { name: 'Rol' });
  const had = await roles.filter({ hasText: other }).count();
  await choose(page, role, other);
  await expect(page.getByText('Cambios guardados')).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('student-class').first()).toBeVisible({ timeout: 15_000 });
  await expect(roles.filter({ hasText: other })).toHaveCount(had + 1);

  // The dates open from the same row.
  await page.getByRole('button', { name: 'Fechas en la clase' }).first().click();
  const dialog = page.getByRole('dialog');
  const lastDay = dialog.getByLabel('Último día', { exact: true });
  await expect(lastDay).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancelar' }).click();
  await expect(dialog).toBeHidden();
});

test('a manager moves a student to another class, and marks them as left', async ({ page }) => {
  await login(page, 'manager');
  await page.goto('/manager/enrolments');
  await page.getByRole('button', { name: /19:00.*Balboa Beginners/ }).click();
  // Someone who has renewed: other tests need those who have not.
  const [{ id }] = await (await page.request.get('/api/manager/terms')).json(); // the latest first
  const { data } = await (await page.request.get(`/api/manager/students?term_id=${id}`)).json();
  const renewed = data
    .filter((s: { enrolments_count: number }) => s.enrolments_count)
    .map((s: { id: number }) => `[href$="/students/${s.id}"]`);
  await page
    .locator('app-roster li')
    .filter({ hasNot: page.getByTestId('partner') })
    .locator(`a:is(${renewed.join(',')})`)
    .last()
    .click();
  // The first class they stay in: the test above may have ended one today,
  // and once today's class has started nothing is left of it to move.
  await page
    .getByTestId('student-class')
    .filter({ hasNotText: /[Hh]asta el/ })
    .locator('button[aria-label="Cambiar de clase"]:enabled')
    .first()
    .click();
  const dialog = page.getByRole('dialog');
  await choose(page, dialog.getByRole('combobox', { name: 'Nueva clase' }), 0);
  await dialog.getByRole('button', { name: 'Cambiar de clase' }).click();
  await expect(page.getByText('Cambiado de clase')).toBeVisible();
  await expect(dialog).toBeHidden();

  await page.getByRole('button', { name: 'Dar de baja' }).click();
  await expect(dialog).toContainText('Su historial se conserva');
  await dialog.getByRole('button', { name: 'Dar de baja' }).click();
  await expect(page.getByRole('button', { name: 'Reactivar' })).toBeVisible();
  await page.getByRole('button', { name: 'Reactivar' }).click();
  await expect(page.getByRole('button', { name: 'Dar de baja' })).toBeVisible();
});

test('a holiday says which classes it cancels before it is saved', async ({ page }) => {
  await login(page, 'manager');
  await page.goto('/manager/setup?tab=holidays');
  await page.getByRole('button', { name: 'Nuevo festivo' }).click();
  const dialog = page.getByRole('dialog');
  // A whole week, two weeks from now: some class falls in it, or the term is over by then.
  const day = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  await dialog.getByLabel('Nombre').fill('Obras en la sala');
  await dialog.getByLabel('Primer día').fill(day(14));
  await dialog.getByLabel('Último día').fill(day(20));
  await expect(dialog.getByTestId('preview')).toContainText(/Se cancelan? \d+ clase|No hay clases/);
  await dialog.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Obras en la sala')).toBeVisible();
});

test('a cancelled class and a deleted holiday offer to say the classes are back on', async ({
  page,
}) => {
  await login(page, 'manager');
  const day = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  const range = `from=${day(3)}&to=${day(10)}`;
  const { data } = await (await page.request.get(`/api/manager/sessions?${range}`)).json();
  const session = data.find((s: { status: string }) => s.status === 'scheduled');
  await page.goto(`/manager/sessions/${session.id}`);
  const dialog = page.getByRole('dialog');
  const more = page.getByRole('button', { name: 'Más', exact: true });
  await more.click();
  await page.getByRole('menuitem', { name: 'Cancelar esta clase' }).click();
  await dialog.getByRole('button', { name: 'Sí, cancelar la clase' }).click();
  await expect(dialog).toBeHidden();
  await more.click();
  await page.getByRole('menuitem', { name: 'Deshacer la cancelación' }).click();
  await expect(dialog.getByRole('checkbox')).toBeChecked();
  await dialog.getByRole('button', { name: 'Sí, recuperar la clase' }).click();
  await expect(dialog).toBeHidden();
  await more.click();
  await expect(page.getByRole('menuitem', { name: 'Cancelar esta clase' })).toBeVisible();

  await page.goto('/manager/setup?tab=holidays');
  await page.getByRole('button', { name: 'Nuevo festivo' }).click();
  await dialog.getByLabel('Nombre').fill('Fiesta local');
  await dialog.getByLabel('Primer día').fill(session.date);
  await dialog.getByLabel('Último día').fill(session.date);
  await dialog.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole('button', { name: /Fiesta local/ }).click();
  await dialog.getByRole('button', { name: 'Eliminar' }).click();
  await expect(dialog).toContainText('volverán al calendario');
  await dialog.getByRole('button', { name: 'Eliminar' }).click();
  await expect(page.getByText('Fiesta local')).toBeHidden();
});
