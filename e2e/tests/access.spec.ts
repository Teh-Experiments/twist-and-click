import { expect, test } from '@playwright/test';
import { addStudent, choosePassword, login, loginAs, logout, unique } from './helpers';
import { emailsTo, passwordLink } from './mailbox';

test('an invited student chooses a password, logs out, and gets back in after forgetting it', async ({
  page,
}) => {
  const name = unique('Irene Invitada');
  const email = `${name.split(' ').pop()}@example.com`;
  await login(page, 'manager');
  await addStudent(page, name, email);
  await logout(page);

  // The invitation: a password that is too weak is refused, a good one opens their home.
  const invitation = await passwordLink(email);
  await page.goto(invitation);
  await expect(
    page.getByRole('heading', { name: '¡Bienvenido/a! Crea tu contraseña' }),
  ).toBeVisible();
  await choosePassword(page, 'corta');
  await expect(page).toHaveURL(/\/reset-password/);
  await choosePassword(page, 'Primera-Clave-1');
  await expect(page.getByText('Contraseña guardada')).toBeVisible();
  await loginAs(page, { email, password: 'Primera-Clave-1' }, 'student');
  await expect(page.getByRole('heading', { name: /Hola, Irene/ })).toBeVisible();

  await page.getByRole('button', { name: email }).click();
  await page.getByRole('menuitem', { name: 'Cerrar sesión' }).click();
  await expect(page).toHaveURL(/\/login/);
  await page.goto('/student');
  await expect(page).toHaveURL(/\/login/);

  // Forgotten: another link, and only the new password works from then on.
  await page.getByRole('link', { name: '¿Has olvidado la contraseña?' }).click();
  // The login page has a field with the same name.
  await expect(page.getByRole('heading', { name: 'Recuperar contraseña' })).toBeVisible();
  await page.getByLabel('Correo electrónico').fill(email);
  await page.getByRole('button', { name: 'Enviar enlace' }).click();
  await expect(page.getByRole('status')).toContainText('recibirás un enlace');
  await page.goto(await passwordLink(email, 2));
  await choosePassword(page, 'Segunda-Clave-2');
  await expect(page.getByText('Contraseña guardada')).toBeVisible();

  await page.goto('/login');
  await page.getByLabel('Correo electrónico').fill(email);
  await page.getByLabel('Contraseña', { exact: true }).fill('Primera-Clave-1');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await loginAs(page, { email, password: 'Segunda-Clave-2' }, 'student');
  await logout(page);

  // The invitation has been used: its link does not open the account again.
  await page.goto(invitation);
  await choosePassword(page, 'Tercera-Clave-3');
  await expect(page.getByRole('alert')).toBeVisible();
});

test('asking for a new password says the same for an email nobody has', async ({ page }) => {
  await page.goto('/forgot-password');
  await page.getByLabel('Correo electrónico').fill('nadie@example.com');
  await page.getByRole('button', { name: 'Enviar enlace' }).click();
  await expect(page.getByRole('status')).toContainText('Si el correo está registrado');
  expect(await emailsTo('nadie@example.com')).toHaveLength(0);
});
