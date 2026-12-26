import { expect, test } from '@playwright/test';
import { DEMO, login } from './helpers';

test('a wrong password is refused, the right one opens the manager home', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/login/);
  await page.getByLabel('Correo electrónico').fill(DEMO.manager.email);
  await page.getByLabel('Contraseña', { exact: true }).fill('not-the-password');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page).toHaveURL(/\/login/);

  await login(page, 'manager');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('the login form asks for the missing fields', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByText('Rellena este campo.')).toHaveCount(2);
});

test('a student lands on their own home and cannot open manager pages', async ({ page }) => {
  await login(page, 'student');
  await expect(page.getByRole('heading', { name: /Hola, Demo/ })).toBeVisible();
  await page.goto('/manager/students');
  await expect(page).not.toHaveURL(/\/manager/);
});

test('after the session ends, logging in again opens the app', async ({ page, context }) => {
  await login(page, 'student');
  await expect(page.getByRole('heading', { name: /Hola, Demo/ })).toBeVisible();
  // An answer still on its way would bring the session's cookie back.
  await page.waitForLoadState('networkidle');
  // The next page asks for several things at once, and each is told to log in.
  await context.clearCookies();
  await page.getByRole('link', { name: 'Mis clases' }).first().click();
  await expect(page).toHaveURL(/\/login/);
  await page.waitForLoadState('networkidle');

  await page.getByLabel('Correo electrónico').fill(DEMO.student.email);
  await page.getByLabel('Contraseña', { exact: true }).fill(DEMO.student.password);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).not.toHaveURL(/\/login/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});
