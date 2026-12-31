import { expect, Locator, Page, test } from '@playwright/test';
import { choose, login, logout } from './helpers';

interface ShagClass {
  id: number;
  discipline: { name: string };
  room: { id: number };
}

/**
 * In the example school Shag Beginners is full, in a room of its own, and others
 * wait for it. The tests before this one may have taken someone out of it, so its
 * room gets as many places as it has students, in the first term where the class
 * still has dates: once its last one of this term has begun, that is the next.
 */
async function fillShag(page: Page): Promise<{ id: number; term: number }> {
  const get = async (path: string) => (await page.request.get(`/api/manager/${path}`)).json();
  const { data: classes }: { data: ShagClass[] } = await get('classes');
  const shag = classes.find((c) => c.discipline.name === 'Shag')!;
  const { terms }: { terms: { id: number; taken: number }[] } = await get(
    `classes/${shag.id}/waitlist`,
  );
  const token = (await page.context().cookies()).find((c) => c.name === 'XSRF-TOKEN')!;
  const saved = await page.request.put(`/api/manager/rooms/${shag.room.id}`, {
    headers: { 'X-XSRF-TOKEN': decodeURIComponent(token.value), Accept: 'application/json' },
    data: { capacity: terms[0].taken },
  });
  expect(saved.ok()).toBe(true);
  return { id: shag.id, term: terms[0].id };
}

test('a student waits for a full class and gets the place someone leaves', async ({ page }) => {
  await login(page, 'manager');
  const shag = await fillShag(page);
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
  const name = await follower.getByRole('link').first().innerText();
  const leave = async (student: Locator) => {
    await student.getByRole('button', { name: 'Quitar de la clase' }).click();
    await dialog.getByRole('button', { name: 'Quitar de la clase' }).click();
    await expect(dialog).toBeHidden();
  };
  await leave(follower);
  // Near the end of a term they may be in the next one already, which is where the place is then.
  await page.goto(`/manager/enrolments?inTerm=${shag.term}&openClass=${shag.id}`);
  // A name: while the list loads, it has empty rows.
  await expect(roster.getByRole('link').first()).toBeVisible();
  const again = roster
    .getByRole('listitem')
    .filter({ has: page.getByRole('link', { name, exact: true }) })
    .filter({ has: page.getByRole('button', { name: 'Quitar de la clase' }) });
  if (await again.isVisible()) await leave(again);
  await page.goto('/manager');
  // On a day with much to look at, it is behind "Ver 1 más".
  const place = page.getByRole('link', { name: /Queda 1 plaza por cubrir en Shag Beginners/ });
  const more = page.getByRole('button', { name: /^Ver \d+ más$/ });
  await expect(place.or(more).first()).toBeVisible();
  if (!(await place.isVisible())) await more.first().click();
  await place.click();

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
