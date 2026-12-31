import { expect, test } from '@playwright/test';
import { addStudent, choose, login, unique } from './helpers';

test('a manager signs one student up for a class, and takes them out', async ({ page }) => {
  const name = unique('Nora Nueva');
  await login(page, 'manager');
  await addStudent(page, name, `${name.split(' ').pop()}@example.com`);

  // From the student's page, into the class of their choice.
  await page.getByRole('button', { name: 'Inscribir en una clase' }).click();
  const dialog = page.getByRole('dialog');
  const add = dialog.getByRole('button', { name: 'Añadir', exact: true });
  // Pressed with something missing, it goes to what is missing.
  const which = dialog.getByRole('combobox', { name: 'Clase', exact: true });
  await add.click();
  await expect(which).toBeFocused();
  await which.click();
  await page
    .getByRole('option', { name: /Balboa.*Beginners/ })
    .first()
    .click();
  // A partnered class needs a role.
  const role = dialog.getByRole('combobox', { name: 'Rol' });
  await add.click();
  await expect(role).toBeFocused();
  await choose(page, role, 'Follower');
  await add.click();
  await expect(dialog).toBeHidden();
  const mine = page.getByTestId('student-class');
  await expect(mine).toHaveCount(1);
  await expect(mine).toContainText('Balboa · Beginners');
  await expect(mine.getByRole('combobox', { name: 'Rol' })).toHaveText('Follower');

  await mine.getByRole('button', { name: 'Quitar de la clase' }).click();
  await expect(dialog).toContainText(`¿Sacar a ${name} de esta clase?`);
  await dialog.getByRole('button', { name: 'Quitar de la clase' }).click();
  await expect(page.getByText('No está inscrito en ninguna clase.')).toBeVisible();
});

test('a manager adds a student from the list of a class', async ({ page }) => {
  const name = unique('Lope Lista');
  await login(page, 'manager');
  await addStudent(page, name, `${name.split(' ').pop()}@example.com`);
  await page.goto('/manager/enrolments');
  await page.getByRole('button', { name: /19:00.*Balboa Beginners/ }).click();
  const roster = page.locator('app-roster');
  // The students to pick from load with the page; the only one with that name is picked.
  const search = roster.getByRole('combobox', { name: 'Añadir alumno' });
  await expect(async () => {
    await search.fill('');
    await search.fill(name);
    await expect(roster.getByText(`${name} · `)).toBeVisible({ timeout: 1000 });
  }).toPass();
  await choose(page, roster.locator('form').getByRole('combobox', { name: 'Rol' }), 'Leader');
  await roster.getByRole('button', { name: 'Añadir', exact: true }).click();

  const row = roster.getByRole('listitem').filter({ hasText: name });
  await expect(row.getByRole('combobox', { name: 'Rol' })).toHaveText('Leader');
  await row.getByRole('button', { name: 'Quitar de la clase' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Quitar de la clase' }).click();
  // Behind an open dialog no row is found, removed or not.
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(row).toHaveCount(0);
});
