import { expect, test } from '@playwright/test';
import { choose, login, unique } from './helpers';

test('a student celebrates their badges once, sets a goal and looks at their progress', async ({
  page,
}) => {
  await login(page, 'student');

  // The demo student has a year behind them: the badges arrive at once.
  const party = page.getByTestId('celebration');
  await expect(
    party.getByRole('heading', { name: /insignias? nuevas?|Nueva insignia/ }),
  ).toBeVisible();
  await party.getByRole('button', { name: '¡Genial!' }).click();
  await expect(party).toBeHidden();
  await page.reload();
  await expect(page.getByText('Próximos 14 días')).toBeVisible();
  await expect(party).toBeHidden();

  await page.getByRole('link', { name: 'Progreso' }).first().click();
  await expect(page).toHaveURL(/\/student\/progress/);
  await expect(page.getByRole('heading', { name: 'Tu progreso' })).toBeVisible();

  // The demo school runs a challenge all term; nobody is ranked, just the total.
  // (Same test, not a new one: logins are limited to 5 a minute per account.)
  await expect(page.getByText('Reto del trimestre').first()).toBeVisible();
  await page.getByTestId('goal').click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Clases que quieres bailar').fill('20');
  await dialog.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText('Objetivo guardado. ¡A por ello!')).toBeVisible();
  await expect(page.getByTestId('goal')).toContainText(/Cambiar mi objetivo|Objetivo conseguido/);

  await page.getByRole('button', { name: 'Desde siempre' }).click();
  await expect(page.getByText('Clases bailadas').first()).toBeVisible();
  // Under the period's panel, what does not change with it, with a name for each colour.
  await expect(page.getByRole('heading', { name: 'Tu recorrido' })).toBeVisible();
  await expect(page.getByLabel('Qué color es cada estilo').getByText('Lindy hop')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Insignias' })).toBeVisible();
  await expect(page.getByText('Semanas seguidas').first()).toBeVisible();

  // "Mis niveles": the demo student leads Lindy hop in its last level and follows in its first.
  const lindy = page
    .getByTestId('my-levels')
    .getByTestId('style-levels')
    .filter({ hasText: 'Lindy hop' });
  await expect(lindy.locator('[data-role="roles.leader"]')).toContainText('Advanced+');
  await expect(lindy.locator('[data-role="roles.leader"]')).toContainText('Nivel 4 de 4');
  await expect(lindy.locator('[data-role="roles.follower"]')).toContainText('Beginners');
  // And in short on their profile.
  await page.goto('/profile');
  await expect(
    page.getByTestId('my-levels').getByRole('heading', { name: 'Mis niveles' }),
  ).toBeVisible();
  await expect(page.getByTestId('my-levels').getByTestId('role-level')).toHaveCount(3);
});

test('a student hides their achievements and brings them back', async ({ page }) => {
  await login(page, 'student');
  await page.goto('/profile');

  const shelf = page.getByTestId('badge-shelf');
  await expect(shelf.getByTestId('medal').first()).toBeVisible();
  await shelf.getByRole('switch').click();
  await expect(shelf.getByTestId('medal')).toHaveCount(0);

  await page.reload();
  await expect(shelf.getByRole('switch')).not.toBeChecked();
  await shelf.getByRole('switch').click();
  await expect(shelf.getByTestId('medal').first()).toBeVisible();
});

test('a manager makes a badge of the school and gives it to a student', async ({ page }) => {
  const name = unique('Alumno del mes');
  await login(page, 'manager');
  await page.goto('/manager/setup?tab=badges');

  await page.getByRole('button', { name: 'Nueva insignia' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Nombre').fill(name);
  await choose(page, dialog.getByLabel('Dibujo'), 'Trofeo');
  await dialog.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialog).toBeHidden();

  const row = page.getByTestId('school-badge').filter({ hasText: name });
  await row.getByRole('button', { name: 'Dar a un alumno' }).click();
  await dialog.getByRole('combobox', { name: 'Alumno' }).fill('student@example.com');
  await expect(dialog.getByText('Demo Student · student@example.com')).toBeVisible();
  await dialog.getByLabel('Nota').fill('Por tu energía');
  await dialog.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText('Insignia entregada')).toBeVisible();
  await expect(row.getByTestId('award')).toContainText('Demo Student');

  // It shows on the student's page, with the ones they earned.
  await page.goto('/manager/students');
  await page.getByRole('searchbox').fill('Demo Student');
  // The list redraws once typing pauses: a click before that is lost.
  await expect(page.getByText('1–1 de 1')).toBeVisible();
  await page.getByRole('link', { name: 'Demo Student' }).first().click();
  // First thing on the page: their levels, role by role.
  const levels = page.getByTestId('student-levels');
  await expect(levels.getByTestId('role-level').first()).toContainText('Advanced+');
  await page.getByRole('tab', { name: 'Insignias' }).click();
  await expect(page.getByTestId('student-badges').getByText(name)).toBeVisible();
  // What is over lives on its own tab: the earlier terms and the levels gone through.
  await page.getByRole('tab', { name: 'Histórico' }).click();
  await expect(page.getByTestId('past-term')).toHaveCount(3);
  await expect(page.getByTestId('level-path').first()).toContainText('Advanced');
});

test('@phone a student opens their progress from the bottom bar', async ({ page }) => {
  await login(page, 'student');
  await page
    .getByRole('navigation')
    .last()
    .getByRole('link', { name: 'Avance' })
    .click();
  await expect(page).toHaveURL(/\/student\/progress/);
  await expect(page.getByRole('heading', { name: 'Tu progreso' })).toBeVisible();
});
