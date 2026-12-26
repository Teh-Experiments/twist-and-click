import { expect, test } from '@playwright/test';
import { choose, login, logout } from './helpers';

test('a manager changes a school rule and it stays after a reload', async ({ page }) => {
  await login(page, 'manager');
  await page.goto('/manager/settings');

  const hours = page.getByLabel('Horas de aviso para recuperar');
  const save = page.getByRole('button', { name: 'Guardar' });
  await expect(save).toBeDisabled();
  await choose(page, hours, '12 h');
  await save.click();
  await expect(page.getByText('Cambios guardados')).toBeVisible();

  await page.reload();
  await expect(page.getByLabel('Horas de aviso para recuperar')).toHaveText('12 h');
});

test('students find the phone and email the school sets', async ({ page }) => {
  await login(page, 'manager');
  await page.goto('/manager/settings');
  await page.getByLabel('Teléfono de la escuela').fill('+34 600 123 456');
  await page.getByLabel('Correo para dudas').fill('hola@example.com');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText('Cambios guardados')).toBeVisible();
  await logout(page);

  await login(page, 'student');
  await page.goto('/profile#contact');
  const card = page.getByTestId('school-contact');
  await expect(card.getByRole('link', { name: /600 123 456/ })).toHaveAttribute(
    'href',
    'tel:+34600123456',
  );
  await expect(card.getByRole('link', { name: /hola@example\.com/ })).toBeInViewport();
});

test('a school sets dark mode for everyone, and later lets each person choose', async ({
  page,
}) => {
  const html = page.locator('html');
  const free = page.getByRole('switch', { name: 'Cada persona elige claro u oscuro' });
  const save = page.getByRole('button', { name: 'Guardar' });
  await login(page, 'manager');
  await page.goto('/manager/settings?section=appearance');
  await expect(html).not.toHaveClass(/dark/);
  await free.click();
  await page.getByTestId('theme-lock').getByRole('button', { name: 'Oscuro' }).click();
  // It is tried out at once.
  await expect(html).toHaveClass(/dark/);
  await save.click();
  await expect(page.getByText('Cambios guardados')).toBeVisible();
  await logout(page);

  // On a light device: the login page and the student's screens are dark, with nothing to switch.
  await page.goto('/login');
  await expect(html).toHaveClass(/dark/);
  await login(page, 'student');
  await expect(html).toHaveClass(/dark/);
  await page.goto('/profile');
  await expect(page.getByRole('heading', { name: 'Cambiar contraseña' })).toBeVisible();
  await expect(page.getByTestId('theme')).toHaveCount(0);
  await logout(page);

  await login(page, 'manager');
  await page.goto('/manager/settings?section=appearance');
  await free.click();
  await save.click();
  await expect(page.getByText('Cambios guardados')).toBeVisible();
  await expect(html).not.toHaveClass(/dark/);
  await page.goto('/profile');
  await expect(page.getByTestId('theme')).toBeVisible();
});

test('a school that changed the code links to it from the login page', async ({ page }) => {
  const link = page.getByRole('link', { name: 'Código fuente' });
  const address = page.getByLabel('Dirección de tu código');
  const save = page.locator('app-source-card').getByRole('button', { name: 'Guardar' });
  await page.goto('/login');
  await expect(page.getByLabel('Correo electrónico')).toBeVisible();
  await expect(link).toHaveCount(0);

  await login(page, 'manager');
  await page.goto('/manager/settings?section=system');
  await address.fill('example.org/our-app');
  await save.click();
  await expect(page.getByRole('alert')).toContainText('https://');
  await address.fill('https://example.org/our-app');
  await save.click();
  await expect(link).toHaveAttribute('href', 'https://example.org/our-app');
  await logout(page);

  await page.goto('/login');
  await expect(link).toHaveAttribute('href', 'https://example.org/our-app');

  await login(page, 'manager');
  await page.goto('/manager/settings?section=system');
  await address.fill('');
  await save.click();
  await expect(link).toHaveCount(0);
});
