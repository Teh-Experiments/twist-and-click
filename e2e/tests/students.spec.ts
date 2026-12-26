import { expect, test } from '@playwright/test';
import { login, unique } from './helpers';

test('a manager adds a student, lands on their page and finds them in the list', async ({
  page,
}) => {
  const name = unique('Lucía Prueba');
  const email = `${name.split(' ').pop()}@example.com`;
  await login(page, 'manager');
  await page.goto('/manager/students');

  await page.getByRole('button', { name: 'Nuevo alumno' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Nombre').fill(name);
  await dialog.getByLabel('Correo electrónico').fill(email);
  await dialog.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialog).toBeHidden();

  // The new student's page opens, with the invitation on its way.
  await expect(page).toHaveURL(/\/manager\/students\/\d+/);
  await expect(page.getByRole('heading', { name })).toBeVisible();
  await expect(page.getByText('Invitación pendiente')).toBeVisible();

  await page.getByRole('link', { name: 'Alumnos' }).first().click();
  await page.getByRole('searchbox').fill(name);
  await expect(page.getByRole('link', { name }).first()).toBeVisible();
});

test('the student form says what is missing', async ({ page }) => {
  await login(page, 'manager');
  await page.goto('/manager/students');
  await page.getByRole('button', { name: 'Nuevo alumno' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialog.getByText('Rellena este campo.')).toHaveCount(2);
});
