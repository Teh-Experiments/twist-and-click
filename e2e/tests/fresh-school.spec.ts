import { expect, Page, test } from '@playwright/test';
import { choose, choosePassword, day, loginAs, logout } from './helpers';
import { FreshSchool } from './fresh-school';
import { emailsTo, passwordLink } from './mailbox';
import { PORTS } from '../ports';

/**
 * A school from nothing, in the order it happens: the install wizard, the
 * emails, the first classes and people, a copy of the database and an update.
 * Each test goes on from the one before, on an app of their own.
 */
test.describe.configure({ mode: 'serial' });

const school = new FreshSchool();
const MARTA = { email: 'marta@fresh.example', password: 'Clave-De-Marta-1' };
const TERESA = { email: 'teresa@fresh.example', password: 'Clave-De-Teresa-1' };
const GABRIEL = { email: 'gabriel@fresh.example', password: 'Clave-De-Gabriel-1' };

test.use({ baseURL: school.url });
test.beforeAll(() => school.start());
test.afterAll(() => school.stop());

/** Opens a tab of School and the form of its button, fills it in and saves it. */
async function addTo(page: Page, tab: string, button: string, values: Record<string, string>) {
  await page.goto(`/manager/setup?tab=${tab}`);
  await page.getByRole('button', { name: button }).first().click();
  const dialog = page.getByRole('dialog');
  for (const [label, value] of Object.entries(values)) {
    await dialog.getByLabel(label, { exact: true }).fill(value);
  }
  await dialog.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialog).toBeHidden();
}

test('the install wizard leaves a school ready for its first manager', async ({ page }) => {
  await school.fillsInSqlite(page);
  // Whatever address is opened, an app that is not installed shows the wizard.
  await page.goto('/manager/students');
  await expect(page).toHaveURL(/\/install$/);
  const next = page.getByRole('button', { name: 'Siguiente' });

  // 1. The server is fine, and only whoever can read its files may go on.
  await page.getByLabel('Código de instalación').fill('AAAA-BBBB-CCCC');
  await next.click();
  await expect(page.getByRole('alert')).toBeVisible();
  await page.getByLabel('Código de instalación').fill(school.setupCode());
  await next.click();

  // 2. The database.
  const { host, port, name, username, password } = school.database;
  await page.getByLabel('Servidor').fill(host);
  await page.getByLabel('Puerto').fill(port);
  await page.getByLabel('Nombre de la base de datos').fill(name);
  await page.getByLabel('Usuario').fill(username);
  await page.getByLabel('Contraseña').fill(password);
  await next.click();

  // 3. The school and its first manager.
  await page.getByLabel('Nombre de la escuela').fill('Escuela Nueva');
  await page.getByLabel('Nombre', { exact: true }).fill('Marta Gestora');
  await page.getByLabel('Correo electrónico').fill(MARTA.email);
  const zone = page.getByRole('combobox', { name: 'Zona horaria' });
  await zone.click();
  await zone.pressSequentially('canary');
  await page.getByRole('option', { name: 'Atlantic/Canary' }).click();
  await expect(zone).toHaveValue('Atlantic/Canary');

  // Loaded again halfway: only the code and the passwords have to be typed again.
  await page.reload();
  await page.getByLabel('Código de instalación').fill(school.setupCode());
  await next.click();
  await expect(page.getByLabel('Nombre de la base de datos')).toHaveValue(name);
  await page.getByLabel('Contraseña').fill(password);
  await next.click();
  await expect(page.getByLabel('Nombre de la escuela')).toHaveValue('Escuela Nueva');
  await expect(zone).toHaveValue('Atlantic/Canary');
  await zone.fill('europe/madrid');
  await zone.press('Tab');
  await expect(zone).toHaveValue('Europe/Madrid');
  await page.getByLabel('Contraseña', { exact: true }).fill(MARTA.password);
  await page.getByRole('button', { name: 'Instalar' }).click();
  await expect(page).toHaveURL(/\/login/, { timeout: 30_000 });
  await expect(page.getByRole('status')).toContainText('La instalación ha terminado.');

  await loginAs(page, MARTA, 'manager');
  await expect(page.getByTestId('getting-started')).toBeVisible();
  await expect(page.getByText('Escuela Nueva').first()).toBeVisible();
  // The wizard is gone for good.
  await page.goto('/install');
  await expect(page).not.toHaveURL(/\/install/);
});

test('the school sets up its email account and sends itself a test', async ({ page }) => {
  await loginAs(page, MARTA, 'manager');
  await page.goto('/manager/settings?section=email');
  await expect(page.getByText('Sin configurar', { exact: true })).toBeVisible();
  await page.getByLabel('Servidor de correo saliente (SMTP)').fill('127.0.0.1');
  await page.getByLabel('Puerto').fill(String(PORTS.smtp));
  await page.getByLabel('Dirección del remitente').fill('hola@fresh.example');
  // The account is only saved for someone who knows the manager's password.
  await page.getByLabel('Tu contraseña, para guardar la cuenta de correo').fill('no-es-esta');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText('La contraseña no es correcta.')).toBeVisible();
  await page.getByLabel('Tu contraseña, para guardar la cuenta de correo').fill(MARTA.password);
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText('Configurado', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Enviar correo de prueba' }).click();
  await expect(page.getByText(`Correo de prueba enviado a ${MARTA.email}.`)).toBeVisible();
  const [email] = await emailsTo(MARTA.email);
  expect(email).toContain('hola@fresh.example');
});

test('the school creates its style, room, term, price and first class', async ({ page }) => {
  await loginAs(page, MARTA, 'manager');
  await addTo(page, 'disciplines', 'Nueva disciplina', { Nombre: 'Tango' });
  const tango = page.getByTestId('discipline').filter({ hasText: 'Tango' });
  for (const level of ['Iniciación', 'Intermedio']) {
    await tango.getByRole('textbox', { name: 'Nuevo nivel' }).fill(level);
    await tango.getByRole('button', { name: 'Añadir' }).click();
    await expect(tango.getByRole('button', { name: `Editar: ${level}` })).toBeVisible();
  }
  await addTo(page, 'rooms', 'Nueva sala', { Nombre: 'Sala Grande', Capacidad: '20' });
  await expect(page.getByText('Sala Grande')).toBeVisible();

  await addTo(page, 'terms', 'Nuevo periodo', {
    Nombre: 'Primer periodo',
    'Primer día': day(-7),
    'Último día': day(56),
  });
  await page.getByTestId('term-prices').click();
  const dialog = page.getByRole('dialog');
  await dialog.getByTestId('price-options').getByLabel('Por mes').fill('45');
  await dialog.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId('term-price')).toContainText('45 € al mes');

  // The teacher first, so the class can be theirs.
  await addTo(page, 'teachers', 'Añadir profesor', {
    Nombre: 'Teresa Profesora',
    'Correo electrónico': TERESA.email,
  });
  const teacher = page.getByTestId('teacher').filter({ hasText: 'Teresa Profesora' });
  await expect(teacher).toContainText('Invitación pendiente');

  await page.goto('/manager/calendar');
  await page.getByRole('button', { name: 'Nueva clase' }).first().click();
  await choose(page, dialog.getByLabel('Disciplina'), 'Tango');
  await choose(page, dialog.getByLabel('Nivel'), 'Iniciación');
  await choose(page, dialog.getByLabel('Sala'), 'Sala Grande');
  await dialog.getByLabel('Hora de inicio').fill('19:30');
  await dialog.getByLabel('Profesorado').click();
  await page.getByTestId('teacher-menu').getByText('Teresa Profesora').click();
  await page.keyboard.press('Escape');
  await dialog.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole('button', { name: 'Semana siguiente' }).click();
  await expect(
    page
      .getByText(/19:30–/)
      .filter({ visible: true })
      .first(),
  ).toBeVisible();
  await logout(page);

  await page.goto(await passwordLink(TERESA.email));
  await choosePassword(page, TERESA.password);
  await expect(page).toHaveURL(/\/login/);
  await loginAs(page, TERESA, 'teacher');
  await page.goto('/teacher/calendar');
  await page.getByRole('button', { name: 'Semana siguiente' }).click();
  await expect(
    page
      .getByText(/19:30–/)
      .filter({ visible: true })
      .first(),
  ).toBeVisible();
});

test('a second manager is invited, gets in, and can be shut out', async ({ page }) => {
  await loginAs(page, MARTA, 'manager');
  await page.goto('/manager/settings?section=managers');
  await page.getByRole('button', { name: 'Invitar a un gestor' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Nombre').fill('Gabriel Gestor');
  await dialog.getByLabel('Correo electrónico').fill(GABRIEL.email);
  await dialog.getByLabel('Tu contraseña').fill(MARTA.password);
  await dialog.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialog).toBeHidden();
  await logout(page);

  await page.goto(await passwordLink(GABRIEL.email));
  await choosePassword(page, GABRIEL.password);
  await expect(page).toHaveURL(/\/login/);
  await loginAs(page, GABRIEL, 'manager');
  await logout(page);

  await loginAs(page, MARTA, 'manager');
  await page.goto('/manager/settings?section=managers');
  const gabriel = page.getByRole('listitem').filter({ hasText: 'Gabriel Gestor' });
  await gabriel.getByRole('button', { name: 'Desactivar' }).click();
  await dialog.getByRole('button', { name: 'Desactivar' }).click();
  await expect(gabriel.getByRole('button', { name: 'Reactivar' })).toBeVisible();
  await logout(page);

  await page.goto('/login');
  await page.getByLabel('Correo electrónico').fill(GABRIEL.email);
  await page.getByLabel('Contraseña', { exact: true }).fill(GABRIEL.password);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
});

test('a copy of the database brings back what was there', async ({ page }) => {
  await loginAs(page, MARTA, 'manager');
  const copies = page.locator('app-backups-card');
  await page.goto('/manager/settings?section=system');
  await copies.getByRole('button', { name: 'Hacer una copia ahora' }).click();
  const byHand = copies.getByRole('listitem').filter({ hasText: 'Hecha a mano' });
  await expect(byHand).toHaveCount(1);
  // Taking the school's data out, putting it back or deleting it asks for her password.
  const withPassword = async (button: string) => {
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Tu contraseña').fill(MARTA.password);
    await dialog.getByRole('button', { name: button }).click();
  };
  await byHand.getByRole('button', { name: 'Descargar' }).click();
  const download = page.waitForEvent('download');
  await withPassword('Descargar');
  expect((await download).suggestedFilename()).toMatch(/^backup-.+\.jsonl\.gz$/);
  await expect(page.getByRole('dialog')).toBeHidden();

  // A room by mistake, and back to the copy.
  await addTo(page, 'rooms', 'Nueva sala', { Nombre: 'Sala Equivocada' });
  await expect(page.getByText('Sala Equivocada')).toBeVisible();
  await page.goto('/manager/settings?section=system');
  await byHand.getByRole('button', { name: 'Recuperar esta copia' }).click();
  const restored = page.waitForEvent('load');
  await withPassword('Recuperar esta copia');
  await restored;
  // How things were just before is kept too.
  await expect(copies.getByText('Antes de recuperar otra')).toBeVisible();

  await page.goto('/manager/setup?tab=rooms');
  await expect(page.getByText('Sala Grande')).toBeVisible();
  await expect(page.getByText('Sala Equivocada')).toHaveCount(0);

  await page.goto('/manager/settings?section=system');
  await byHand.getByRole('button', { name: 'Eliminar' }).click();
  await withPassword('Eliminar');
  await expect(byHand).toHaveCount(0);
});

test('after uploading a later version, a manager updates the database', async ({ page }) => {
  await loginAs(page, MARTA, 'manager');
  school.uploadLaterVersion();
  await page.goto('/manager');
  await expect(page.getByRole('heading', { name: 'Hay una nueva versión' })).toBeVisible();
  await logout(page);

  // Nobody else can go on meanwhile, or start the update.
  await loginAs(page, TERESA, 'teacher');
  await expect(
    page.getByRole('heading', { name: 'La aplicación se está actualizando' }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Actualizar ahora' })).toHaveCount(0);
  await logout(page);

  await loginAs(page, MARTA, 'manager');
  await page.getByRole('button', { name: 'Actualizar ahora' }).click();
  await expect(page.getByRole('heading', { name: 'Hay una nueva versión' })).toBeHidden();
  await page.goto('/manager/settings?section=system');
  await expect(page.getByText('La base de datos está al día.')).toBeVisible();
  await expect(page.locator('app-backups-card').getByText('Antes de actualizar')).toBeVisible();
});
