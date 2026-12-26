import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { choose, login } from './helpers';

test('a manager filters the students by discipline and term, and Back keeps the view', async ({
  page,
}) => {
  await login(page, 'manager');
  await page.goto('/manager/students');
  await expect(page.getByText(/\d+–\d+ de \d+/)).toBeVisible();

  // Disciplines: each row left shows the chosen one among its badges.
  const disciplines = page.getByRole('combobox', { name: 'Disciplinas' });
  await disciplines.click();
  const first = page.getByRole('listbox').getByRole('option').first();
  const name = (await first.textContent())!.trim();
  await first.click();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/disciplines=\d+/);
  await expect(disciplines).toContainText(name);
  const rows = page.locator('tbody tr');
  await expect(rows.first()).toBeVisible();
  for (const row of await rows.all()) await expect(row).toContainText(name);

  // A student's page, then Back: the same view.
  await rows.first().getByRole('link').click();
  await expect(page).toHaveURL(/\/manager\/students\/\d+/);
  await page.goBack();
  await expect(page).toHaveURL(/disciplines=\d+/);
  await expect(disciplines).toContainText(name);

  // Another term: the figures are for it, and Clear filters goes back to everyone now.
  const term = page.getByRole('combobox', { name: 'Periodo' });
  await choose(page, term, 0);
  await expect(page).toHaveURL(/term=\d+/);
  await page.getByRole('button', { name: 'Quitar filtros' }).click();
  await expect(page).not.toHaveURL(/term=|disciplines=/);
  await expect(page.getByRole('button', { name: 'Quitar filtros' })).toBeHidden();
});

test('a manager reminds who has not renewed and downloads the list', async ({ page }) => {
  await login(page, 'manager');
  await page.goto('/manager/students');
  await expect(page.getByText(/\d+–\d+ de \d+/)).toBeVisible();

  // Ticked rows: the spreadsheet has them and nobody else.
  const boxes = page.locator('tbody').getByRole('checkbox');
  await boxes.nth(0).click();
  await boxes.nth(1).click();
  await expect(page.getByText('2 seleccionados')).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar CSV' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^students-.+\.csv$/);
  const lines = readFileSync((await file.path())!, 'utf8')
    .trim()
    .split(/\r\n/);
  expect(lines).toHaveLength(3);
  await page.getByRole('button', { name: 'Quitar la selección' }).click();
  await expect(page.getByText('2 seleccionados')).toBeHidden();

  // Next term: those who danced until the end of this one and have not signed up.
  await choose(page, page.getByRole('combobox', { name: 'Periodo' }), 0);
  await page.getByRole('tab', { name: /Sin renovar/ }).click();
  await expect(page).toHaveURL(/filter=notRenewed/);
  await expect(page.locator('tbody tr').first()).toContainText('Sin clases');

  await page.getByRole('button', { name: /Recordar inscripción/ }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Tu mensaje (opcional)').fill('Reserva antes del viernes');
  await dialog.getByRole('button', { name: 'Enviar' }).click();
  await expect(page.getByText(/El recordatorio va de camino a \d+ alumno/)).toBeVisible();
});
