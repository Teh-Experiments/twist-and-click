import { expect, test } from '@playwright/test';
import { addToClass, choose, login, unique } from './helpers';

test("a manager can clear a student's last day in a class", async ({ page }) => {
  await login(page, 'manager');
  await page.goto('/manager/enrolments');
  // One with students: other tests add classes that have none.
  await page
    .getByRole('button', { name: /(^|\D)[1-9]\d* de \d+ plazas/ })
    .first()
    .click();
  await page.getByRole('button', { name: 'Fechas en la clase' }).first().click();

  const lastDay = page.getByLabel('Último día', { exact: true });
  const error = page.getByText('Revisa este valor.');
  await lastDay.fill('2026-12-21');
  await lastDay.click({ position: { x: 20, y: 15 } });

  // The day alone removed: not a date, so it says so once left.
  await page.keyboard.press('Backspace');
  await lastDay.blur();
  await expect(error).toBeVisible();

  // The month and year too: empty, which is allowed.
  await lastDay.click({ position: { x: 20, y: 15 } });
  for (let part = 0; part < 2; part++) {
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Backspace');
  }
  await lastDay.blur();
  await expect(error).toBeHidden();

  // Or all at once with the button, for a whole date and for a half-typed one.
  const clear = page.getByRole('button', { name: 'Vaciar «Último día»' });
  await expect(clear).toBeHidden();
  await lastDay.fill('2026-12-21');
  await page.screenshot({ path: 'e2e/test-results/clear.png' });
  await clear.click();
  await expect(lastDay).toHaveValue('');
  await lastDay.click({ position: { x: 20, y: 15 } });
  await page.keyboard.press('2');
  await clear.click();
  await expect(clear).toBeHidden();
  expect(await lastDay.evaluate((el: HTMLInputElement) => el.validity.badInput)).toBe(false);
});

test('copying enrolments shows who is copied, with a tick each', async ({ page }) => {
  await login(page, 'manager');
  await page.goto('/manager/enrolments');
  // The next term, where the demo has students still to renew.
  await choose(page, page.getByLabel('Periodo', { exact: true }), 0);
  await page.getByRole('button', { name: 'Copiar de otro periodo' }).click();
  const dialog = page.getByRole('dialog');
  const copy = dialog.getByRole('button', { name: /^Copiar/ });
  const students = dialog.getByRole('listitem').getByRole('checkbox');
  await expect(students.first()).toBeVisible();
  // Nothing ticked, nothing to copy.
  const ticked = dialog.getByRole('checkbox', { checked: true });
  for (let left = await ticked.count(); left; left = await ticked.count()) {
    await ticked.first().click();
    await expect(ticked).not.toHaveCount(left);
  }
  await expect(copy).toBeDisabled();
  await students.first().click();
  await expect(copy).toBeEnabled();
  await copy.click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText(/inscripci(ón|ones) copiada/)).toBeVisible();
});

test('a manager finds which classes have a place for a level and role', async ({ page }) => {
  await login(page, 'manager');
  await page.goto('/manager/enrolments');
  const groups = page.getByTestId(/^group-/);
  await expect(page.getByTestId(/^group-day-/).first()).toBeVisible();
  const finder = page.getByTestId('room-finder');
  await choose(page, finder.getByLabel('Rol'), 'Leader');
  await choose(page, finder.getByLabel('Nivel'), 1);
  await expect(page.getByTestId(/^group-(needed|room|uneven|full)$/).first()).toBeVisible();
  await expect(page.getByTestId(/^group-day-/)).toHaveCount(0);
  await finder.getByRole('button', { name: 'Ver todas' }).click();
  await expect(groups.first()).toHaveAttribute('data-testid', /^group-day-/);
});

test('the guide to change terms marks who goes on and enrols them', async ({ page }) => {
  await login(page, 'manager');
  // In the first week of a term the guide is still about the one before, and
  // everyone in the example school has gone on by then: this one has not.
  const name = unique('Nadia');
  const { term } = await (await page.request.get('/api/manager/term-change')).json();
  const { data: classes } = await (await page.request.get('/api/manager/classes')).json();
  // One without roles: other tests need a class that is short of leaders.
  const solo = classes.find((c: { discipline: { partnered: boolean } }) => !c.discipline.partnered);
  await addToClass(page, name, solo.id, [term.id]);
  await page.goto('/manager/enrolments');
  await page.getByRole('link', { name: 'Cambio de periodo' }).click();
  const unanswered = page.getByTestId('answers-unanswered');
  const row = unanswered
    .getByRole('listitem')
    .filter({ has: page.getByRole('link', { name, exact: true }) });
  await row.getByRole('button', { name: 'Sigue', exact: true }).click();
  await expect(unanswered.getByRole('link', { name, exact: true })).toHaveCount(0);

  const stays = page.getByTestId('answers-stays');
  await stays.getByRole('button', { name: /^Siguen/ }).click();
  const marked = stays
    .getByRole('listitem')
    .filter({ has: page.getByRole('link', { name, exact: true }) });
  await expect(marked.getByRole('button', { name: 'Sigue', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await page
    .getByTestId('step-3')
    .getByRole('button', { name: /^Inscribir a \d+ alumno/ })
    .click();
  await expect(page.getByText(/\d+ alumnos? inscritos?/)).toBeVisible();
  await expect(marked).toContainText('Ya tiene clase en');
  await expect(marked.getByRole('button', { name: 'No sigue' })).toBeDisabled();
});
