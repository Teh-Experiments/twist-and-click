import { expect, test } from '@playwright/test';
import { login } from './helpers';

test('a manager limits a class in the form of its term, and goes over the limit', async ({
  page,
}) => {
  await login(page, 'manager');
  const get = async (path: string) => (await page.request.get(`/api/manager/${path}`)).json();
  const today = new Date().toISOString().slice(0, 10);
  const terms: { id: number; name: string; starts_on: string; ends_on: string }[] =
    await get('terms');
  const term = terms.find((t) => t.starts_on <= today && today <= t.ends_on)!;
  const { classes } = await get(`terms/${term.id}/enrolments`);
  // A class without roles, so adding someone asks for nothing else.
  const solo = classes.find(
    (c: { discipline: { partnered: boolean }; counts: { total: number } }) =>
      !c.discipline.partnered && c.counts.total > 1,
  );
  const students: number = solo.counts.total;

  const dialog = page.getByRole('dialog');
  const limit = dialog.locator(`#td-limit-${solo.id}`);
  const openTerm = async () => {
    await page.goto('/manager/setup?tab=terms');
    await page.getByRole('button', { name: `Editar: ${term.name}` }).click();
    await dialog.getByText('Alumnos por clase').click();
    await expect(limit).toBeVisible();
  };
  await openTerm();
  await limit.fill('0');
  await dialog.getByRole('button', { name: 'Guardar' }).click();
  await expect(limit).toBeFocused();
  await limit.fill(`${students - 1}`);
  await dialog.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialog).toBeHidden();

  // One over already; another student can be added all the same.
  await page.goto(`/manager/enrolments?openClass=${solo.id}`);
  const row = page.locator(`#class-${solo.id}`);
  const places = row.getByTestId('capacity');
  await expect(places).toHaveText(
    `${students} alumnos, 1 por encima del límite de ${students - 1}`,
  );
  await row.getByRole('combobox', { name: 'Añadir alumno' }).fill('a');
  await row.getByRole('option').first().click();
  await row.getByRole('button', { name: 'Añadir', exact: true }).click();
  await expect(places).toHaveText(
    `${students + 1} alumnos, 2 por encima del límite de ${students - 1}`,
  );

  // Empty again: the room's capacity counts.
  await openTerm();
  await expect(limit).toHaveValue(`${students - 1}`);
  await limit.fill('');
  await dialog.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialog).toBeHidden();
  await page.goto('/manager/enrolments');
  await expect(row).not.toContainText('por encima');
});
