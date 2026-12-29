import { expect, Page, test } from '@playwright/test';
import { choose, login, unique } from './helpers';

/**
 * Three days after today at the school (1 = Monday). The demo adds a class
 * that starts a few hours after it is seeded (DemoSchoolActivity::openSpotsNow),
 * so today or tomorrow, at any time: a weekday that is neither stays clear.
 */
function clearWeekday(): number {
  const short = new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'Europe/Madrid' });
  const today = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(short.format(new Date()));
  return ((today + 3) % 7) + 1;
}

/** From Friday on, that weekday is next week, and a new class has no dates before today. */
async function showClearWeekday(page: Page): Promise<void> {
  if (clearWeekday() <= 3) await page.getByRole('button', { name: 'Semana siguiente' }).click();
}

test('a manager adds a weekly class and it shows on the calendar', async ({ page }) => {
  const teacher = unique('Profe');
  await login(page, 'manager');
  await page.goto('/manager/calendar');

  await page.getByRole('button', { name: 'Nueva clase' }).first().click();
  const dialog = page.getByRole('dialog');
  // Discipline and level are required.
  await dialog.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialog.getByText('Rellena este campo.')).toHaveCount(2);

  await choose(page, dialog.getByLabel('Disciplina'), 0);
  await choose(page, dialog.getByLabel('Nivel'), 0);
  await choose(page, dialog.getByLabel('Día de la semana'), clearWeekday() - 1);
  // The demo's weekly classes all end by 21:30.
  await dialog.getByLabel('Hora de inicio').fill('21:30');
  await dialog.getByLabel('O solo un nombre, sin cuenta').fill(teacher);
  await dialog.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialog).toBeHidden();

  await showClearWeekday(page);
  await expect(page.getByText(teacher).filter({ visible: true })).toBeVisible();
});

test('saving a class says who would have two at the same time, and asks first', async ({
  page,
}) => {
  await login(page, 'manager');
  await page.goto('/manager/calendar');
  const dialog = page.getByRole('dialog');
  const question = page
    .getByRole('alertdialog')
    .or(dialog.filter({ hasText: '¿Guardar igualmente?' }));

  // Two classes with the same teacher, each in its own room, before any of the demo's.
  const fillClass = async (room: number) => {
    await page.getByRole('button', { name: 'Nueva clase' }).first().click();
    await choose(page, dialog.getByLabel('Disciplina'), 0);
    await choose(page, dialog.getByLabel('Nivel'), 0);
    await choose(page, dialog.getByLabel('Sala'), room);
    await choose(page, dialog.getByLabel('Día de la semana'), clearWeekday() - 1);
    await dialog.getByLabel('Hora de inicio').fill('04:30');
    await dialog.getByRole('button', { name: 'Profesorado' }).click();
    await page.getByTestId('teacher-menu').getByRole('menuitemcheckbox').first().click();
    await page.keyboard.press('Escape');
    await dialog.getByRole('button', { name: 'Guardar' }).click();
  };
  const blocks = page.getByText(/04:30–/).filter({ visible: true });

  await fillClass(0);
  await expect(dialog).toBeHidden();
  await showClearWeekday(page);
  await expect(blocks).toHaveCount(1);

  await fillClass(1);
  await expect(question).toContainText('Estas personas tendrán dos clases a la misma hora.');
  await expect(question).toContainText('a las 04:30:');
  await question.getByRole('button', { name: 'Cancelar' }).click();
  await expect(question).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Guardar' }).click();
  await question.getByRole('button', { name: 'Guardar igualmente' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(blocks).toHaveCount(2);
});

test('a weekly class changes its time from a date to come', async ({ page }) => {
  const from = new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10);
  await login(page, 'manager');
  await page.goto('/manager/calendar');
  await page
    .getByRole('button', { name: /^Editar la clase semanal/ })
    .first()
    .click();
  const dialog = page.getByRole('dialog');
  const before = await dialog.getByLabel('Hora de inicio').inputValue();
  await expect(dialog.getByTestId('reach')).toBeHidden();
  // The demo's classes start on the hour or half past, from the afternoon on.
  await dialog.getByLabel('Hora de inicio').fill('08:10');
  await dialog.getByLabel('Desde qué fecha').fill(from);
  await expect(dialog.getByTestId('reach')).toContainText('El cambio afecta a');
  await dialog.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialog).toBeHidden();
  // The calendar loads again after saving; the form opens with what it has.
  await page.waitForLoadState('networkidle');

  // This week it is as it was, and the form shows what is coming.
  const time = page.getByText(/08:10–/).filter({ visible: true });
  await expect(time).toHaveCount(0);
  await page
    .getByRole('button', { name: /^Editar la clase semanal/ })
    .first()
    .click();
  await expect(dialog.getByLabel('Hora de inicio')).toHaveValue(before);
  await expect(dialog.getByTestId('planned-change')).toContainText('08:10');
  await dialog.getByRole('button', { name: 'Cancelar' }).click();
  for (let week = 0; week < 3; week++)
    await page.getByRole('button', { name: 'Semana siguiente' }).click();
  await expect(time.first()).toBeVisible();
});

test('one date moves to another time and back, and the rest stay', async ({ page }) => {
  await login(page, 'manager');
  await page.goto('/manager/calendar');
  await page.getByRole('button', { name: 'Semana siguiente' }).click();
  await page.locator('app-session-block a').filter({ visible: true }).last().click();
  await expect(page).toHaveURL(/\/manager\/sessions\/\d+$/);
  await page.getByRole('button', { name: 'Más', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Cambiar hora o sala solo este día' }).click();
  const dialog = page.getByRole('dialog');
  // The demo's classes start on the hour or half past, from the afternoon on.
  await dialog.getByLabel('Hora de inicio').fill('07:05');
  await dialog.getByRole('button', { name: 'Cambiar este día' }).click();
  const moved = page.getByTestId('moved');
  await expect(moved).toContainText('Cambio solo este día');
  await expect(page.getByText(/07:05–/)).toBeVisible();

  await moved.getByRole('button', { name: 'Volver a lo habitual' }).click();
  await dialog.getByRole('button', { name: 'Volver a lo habitual' }).click();
  await expect(moved).toHaveCount(0);
  await expect(page.getByText(/07:05–/)).toHaveCount(0);
});

test('someone fills the place of a missing leader or follower, just that day', async ({ page }) => {
  await login(page, 'manager');
  // A date to come that is short of a role, past the class other tests use today.
  const id = await page.evaluate(async () => {
    const day = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
    const res = await fetch(`/api/manager/sessions?from=${day(2)}&to=${day(28)}`, {
      headers: { Accept: 'application/json' },
    });
    const { data } = await res.json();
    type Row = { id: number; status: string; counts: { missing: { count: number } | null } };
    return (data as Row[]).find((s) => s.status === 'scheduled' && s.counts.missing)?.id;
  });
  expect(id).toBeTruthy();
  await page.goto(`/manager/sessions/${id}`);
  const missing = page.getByTestId('cover-row');
  const before = await missing.innerText();
  await missing.getByRole('button', { name: 'Añadir a alguien' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: 'Elige a alguien' })).toBeDisabled();
  await dialog.getByRole('radio', { disabled: false }).first().check();
  await dialog.getByRole('button', { name: /^Añadir a / }).click();
  await expect(dialog).toBeHidden();
  const added = page.getByText('Añadido por la escuela');
  await expect(added).toBeVisible();

  await page
    .getByRole('listitem')
    .filter({ has: added })
    .getByRole('button', { name: 'Liberar' })
    .click();
  await dialog.getByRole('button', { name: 'Liberar' }).click();
  await expect(added).toHaveCount(0);
  await expect(missing).toHaveText(before.replace(/\n+/g, ' '), { ignoreCase: true });
});

test('someone visiting from another city is written down for one class', async ({ page }) => {
  await login(page, 'manager');
  await page.goto('/manager/calendar');
  await page.getByRole('button', { name: 'Semana siguiente' }).click();
  await page.locator('app-session-block a').filter({ visible: true }).last().click();
  await expect(page).toHaveURL(/\/manager\/sessions\/\d+$/);

  const name = unique('Visita');
  await page.getByRole('button', { name: 'Añadir visitante' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Nombre').fill(name);
  const role = dialog.getByLabel('Rol');
  if (await role.count()) await choose(page, role, 'Follower');
  await dialog.getByLabel('Nota (opcional)').fill('Baila en Lisboa');
  await dialog.getByRole('button', { name: 'Añadir visitante' }).click();
  await expect(dialog).toBeHidden();
  const visitor = page.getByRole('listitem').filter({ hasText: name });
  await expect(visitor).toContainText('Visitante');
  await expect(visitor).toContainText('Baila en Lisboa');
  await expect(page.getByText(/más \d+ (visitante|de visita)/).first()).toBeVisible();

  // Without a price of their own, they pay the class's for a single class.
  const paid = visitor.getByTestId('visitor-price');
  await expect(paid).toHaveText(/^\s*1[25]\s€\s*$/);
  await paid.click();
  await dialog.getByLabel('Lo que paga').fill('9,50');
  await dialog.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialog).toBeHidden();
  await expect(paid).toHaveText(/^\s*9,50\s€\s*$/);

  // A holiday that day says whom to tell, since the app can't write to them.
  const classDate = page.url();
  const id = classDate.split('/').pop();
  const { data } = await (await page.request.get(`/api/manager/sessions/${id}`)).json();
  await page.goto('/manager/setup?tab=holidays');
  await page.getByRole('button', { name: 'Nuevo festivo' }).click();
  await dialog.getByLabel('Primer día').fill(data.date);
  await expect(dialog.getByTestId('untold')).toContainText(name);
  await dialog.getByRole('button', { name: 'Cancelar' }).click();
  await page.goto(classDate);

  await visitor.getByRole('button', { name: 'Quitar' }).click();
  await dialog.getByRole('button', { name: 'Quitar' }).click();
  await expect(visitor).toHaveCount(0);
});
