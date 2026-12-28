import { expect, test } from '@playwright/test';
import { choose, login, logout } from './helpers';

/** In the example school only Shag Beginners is full, and others wait for it already. */
test('a student waits for a full class and gets the place someone leaves', async ({ page }) => {
  await login(page, 'student');
  await page.goto('/student/classes');
  await page.getByRole('button', { name: 'Esperar plaza en una clase llena' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Shag');
  await choose(page, dialog.getByRole('combobox', { name: 'Tu rol' }), 'Follower');
  await dialog.getByRole('button', { name: 'Apuntarme' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId('waiting-lists')).toContainText('Shag');

  // Someone leaves the class, and Today says that there is a place.
  await logout(page);
  await login(page, 'manager');
  await page.goto('/manager/enrolments');
  await page.getByText('Solo con lista de espera').click();
  await page.getByRole('button', { name: /Shag Beginners/ }).click();
  const roster = page.locator('app-roster');
  await roster.getByRole('button', { name: 'Quitar de la clase' }).first().click();
  await dialog.getByRole('button', { name: 'Quitar de la clase' }).click();
  await expect(dialog).toBeHidden();
  await page.goto('/manager');
  await page.getByRole('link', { name: /Queda 1 plaza por cubrir en Shag Beginners/ }).click();

  // The manager gives it to them, though others came first.
  const list = page.locator('app-class-waitlist');
  const row = list.getByRole('listitem').filter({ hasText: 'Demo Student' });
  await row.getByRole('button', { name: 'Dar plaza' }).click();
  await dialog.getByRole('button', { name: 'Inscribir' }).click();
  await expect(dialog).toBeHidden();
  await expect(row).toHaveCount(0);
  await expect(list.getByRole('listitem')).toHaveCount(3);
  await expect(roster.getByRole('listitem').filter({ hasText: 'Demo Student' })).toHaveCount(1);

  // They are told, and the class is one of theirs.
  await logout(page);
  await login(page, 'student');
  await page.goto('/student/classes');
  await expect(page.getByTestId('class-card').filter({ hasText: 'Shag' })).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Salir de la lista' })).toHaveCount(0);
});
