import { expect, Page, test } from '@playwright/test';
import { choose, login, logout } from './helpers';

/**
 * In the example school Shag Beginners is full, in a room of its own, and others
 * wait for it. The tests before this one may have taken someone out of it, so its
 * room gets as many places as it has students.
 */
async function fillShag(page: Page): Promise<void> {
  const get = async (path: string) => (await page.request.get(`/api/manager/${path}`)).json();
  const today = new Date().toISOString().slice(0, 10);
  const terms: { id: number; starts_on: string; ends_on: string }[] = await get('terms');
  const term = terms.find((t) => t.starts_on <= today && today <= t.ends_on)!;
  const { classes } = await get(`terms/${term.id}/enrolments`);
  const shag = classes.find((c: { discipline: { name: string } }) => c.discipline.name === 'Shag');
  const token = (await page.context().cookies()).find((c) => c.name === 'XSRF-TOKEN')!;
  const saved = await page.request.put(`/api/manager/rooms/${shag.room.id}`, {
    headers: { 'X-XSRF-TOKEN': decodeURIComponent(token.value), Accept: 'application/json' },
    data: { capacity: shag.counts.total },
  });
  expect(saved.ok()).toBe(true);
}

test('a student waits for a full class and gets the place someone leaves', async ({ page }) => {
  await login(page, 'manager');
  await fillShag(page);
  await logout(page);

  await login(page, 'student');
  await page.goto('/student/classes');
  await page.getByRole('button', { name: 'Esperar plaza en una clase llena' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Shag');
  await choose(page, dialog.getByRole('combobox', { name: 'Tu rol' }), 'Follower');
  await dialog.getByRole('button', { name: 'Apuntarme' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId('waiting-lists')).toContainText('Shag');

  // A follower leaves the class, and Today says that there is a place.
  await logout(page);
  await login(page, 'manager');
  await page.goto('/manager/enrolments');
  await page.getByText('Solo con lista de espera').click();
  await page.getByRole('button', { name: /Shag Beginners/ }).click();
  const roster = page.locator('app-roster');
  const follower = roster.getByRole('listitem').filter({ hasText: 'Follower' }).first();
  await follower.getByRole('button', { name: 'Quitar de la clase' }).click();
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
