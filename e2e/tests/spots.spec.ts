import { expect, test } from '@playwright/test';
import { login } from './helpers';

test('a student takes an open spot and gives it back', async ({ page }) => {
  await login(page, 'student');
  await page
    .getByRole('navigation')
    .first()
    .getByRole('link', { name: /Plazas libres/ })
    .click();
  await expect(page).toHaveURL(/\/student\/spots/);

  // The demo has a class within hours that is short of leaders, which this student is.
  const main = page.getByRole('main');
  const take = main.getByRole('button', { name: 'Coger plaza de Leader' });
  await expect(take.first()).toBeVisible();
  const open = await take.count();
  await take.first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Coger la plaza' }).click();
  await expect(page.getByText('Plaza cogida. ¡Te esperamos!')).toBeVisible();
  const mine = main.locator('section', { hasText: 'Mis plazas' });
  await expect(mine.getByRole('listitem')).toHaveCount(1);

  // It is in their calendar, on Home.
  await page.goto('/student');
  await expect(page.getByText('Tu plaza, como Leader').first()).toBeVisible();

  await page.goto('/student/spots');
  await mine.getByRole('button', { name: 'Liberar plaza' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Liberar plaza' }).click();
  await expect(page.getByText('Plaza liberada')).toBeVisible();
  await expect(mine).toBeHidden();
  await expect(take).toHaveCount(open);
});

test('a student asks to be told when a class has an open spot', async ({ page }) => {
  await login(page, 'student');
  await page.goto('/student/spots');
  const alert = page.locator('app-spot-alerts').getByRole('switch').first();
  await expect(alert).not.toBeChecked();
  await alert.click();
  await expect(page.getByText('Te avisaremos cuando se abra una plaza en esta clase')).toBeVisible();

  await page.reload();
  await expect(alert).toBeChecked();
  await alert.click();
  await expect(page.getByText('Ya no recibirás avisos de esta clase.')).toBeVisible();
  await expect(alert).not.toBeChecked();
});
