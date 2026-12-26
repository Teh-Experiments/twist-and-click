import { expect, test } from '@playwright/test';
import { login, logout, unique } from './helpers';

test('a manager publishes an event and a student finds it with its sign-up link', async ({
  page,
}) => {
  const name = unique('Social de prueba');
  await login(page, 'manager');
  await page.goto('/manager/events');
  await page.getByRole('link', { name: 'Añadir evento' }).click();
  await expect(page).toHaveURL(/\/manager\/events\/new/);

  await page.getByLabel('Nombre', { exact: true }).fill(name);
  await page.getByRole('button', { name: 'Añadir una fecha' }).click();
  await page.getByLabel('Enlace para apuntarse o entradas').fill('https://forms.example/social');
  // The preview beside the form is the card students will see.
  await expect(page.getByRole('complementary').getByText(name)).toBeVisible();
  await page.getByRole('button', { name: 'Publicar' }).click();
  await expect(page).toHaveURL(/\/manager\/events\/\d+$/);
  await expect(page.getByText('Publicado').first()).toBeVisible();

  await logout(page);
  await login(page, 'student');
  await page.goto('/student/events');
  await page.getByRole('link', { name: new RegExp(name) }).click();
  await expect(page.getByRole('heading', { name })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Apuntarme' })).toHaveAttribute(
    'href',
    'https://forms.example/social',
  );
  await expect(page.getByRole('button', { name: 'Añadir a mi calendario' })).toBeVisible();
});

test('the example school has events for students and teachers', async ({ page }) => {
  await login(page, 'teacher');
  await page.goto('/teacher/events');
  await expect(page.getByTestId('event-card').first()).toBeVisible();
});
