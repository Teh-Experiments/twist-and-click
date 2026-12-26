import { expect, test } from '@playwright/test';
import { login } from './helpers';

test('a student says they cannot come to a class, then takes it back', async ({ page }) => {
  await login(page, 'student');

  // The last of the next two weeks: a notice for a class within hours can't be taken back.
  const agenda = page.getByTestId('agenda');
  const cantGo = agenda.getByRole('button', { name: 'No puedo ir' }).last();
  await expect(cantGo).toBeVisible();
  await cantGo.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText(/^¿No vas a .+ a las \d\d:\d\d\?$/)).toBeVisible();
  await dialog.getByRole('button', { name: 'Avisar' }).click();
  await expect(page.getByText('Aviso enviado a la escuela')).toBeVisible();

  await agenda.getByRole('button', { name: 'Retirar aviso' }).last().click();
  await expect(page.getByText('Aviso retirado')).toBeVisible();
});

test('a student who will be away tells the school about every class at once', async ({ page }) => {
  await login(page, 'student');
  await page.goto('/student/absences');
  await page.getByRole('button', { name: 'Voy a estar fuera' }).click();
  const dialog = page.getByRole('dialog');
  const day = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  await dialog.getByLabel('Primer día').fill(day(8));
  await dialog.getByLabel('Último día').fill(day(28));
  const send = dialog.getByRole('button', { name: /^Avisar de \d+ clases$/ });
  const label = (await send.textContent())!.trim();
  // One of them they do go to.
  await dialog.locator('[role="checkbox"]:enabled').first().click();
  const fewer = Number(label.match(/\d+/)![0]) - 1;
  await dialog.getByRole('button', { name: new RegExp(`^Avisar de ${fewer} clase`) }).click();
  await expect(page.getByText(new RegExp(`Avisos? enviados?: ${fewer} clase`))).toBeVisible();
  await expect(page.getByRole('button', { name: 'Retirar aviso' }).first()).toBeVisible();
});
