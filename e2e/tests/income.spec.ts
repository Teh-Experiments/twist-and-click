import { expect, test } from '@playwright/test';
import { choose, login, unique } from './helpers';

test('a manager changes a price, and the expected income follows', async ({ page }) => {
  await login(page, 'manager');
  const total = page.getByTestId('income-year-total').locator('.display-num');
  /** The year's total as a number: "12.345,50 €" is 12345.5. */
  const euros = async () =>
    Number((await total.innerText()).replace(/[^\d,]/g, '').replace(',', '.'));
  const openIncome = async () => {
    await page.goto('/manager/stats');
    await page.getByRole('tab', { name: 'Ingresos' }).click();
    await expect(total).toBeVisible();
  };
  /** Sets the month's price of the running term, and says what it was. */
  const setPrice = async (price: (now: string) => string) => {
    await page.goto('/manager/setup?tab=terms');
    await page.getByTestId('term-prices').first().click();
    const dialog = page.getByRole('dialog');
    const month = dialog.getByTestId('price-options').getByLabel('Por mes');
    await expect(month).not.toHaveValue('');
    const before = await month.inputValue();
    await month.fill(price(before));
    await dialog.getByRole('button', { name: 'Guardar' }).click();
    await expect(dialog).toBeHidden();
    return before;
  };

  await openIncome();
  const before = await euros();
  expect(before).toBeGreaterThan(0);
  await expect(page.getByTestId('income-classes').getByRole('row').nth(1)).toBeVisible();
  await expect(page.getByTestId('income-terms')).toContainText('€');

  const price = await setPrice((now) => String(Number(now) + 10));
  await expect(page.getByTestId('term-price').first()).toContainText(
    `${Number(price) + 10} € al mes`,
  );
  await openIncome();
  await expect.poll(euros).toBeGreaterThan(before);

  await setPrice(() => price);
  await openIncome();
  await expect.poll(euros).toBe(before);
});

test('a manager gives a badge to a student who brings in a lot', async ({ page }) => {
  await login(page, 'manager');
  const name = unique('Corazón de la escuela');
  await page.goto('/manager/setup?tab=badges');
  await page.getByRole('button', { name: 'Nueva insignia' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Nombre').fill(name);
  await dialog.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialog).toBeHidden();

  await page.goto('/manager/stats?view=income');
  const list = page.getByTestId('income-students');
  const rows = list.locator('tbody tr');
  await expect(rows).toHaveCount(10);

  // One term instead of the year, kept in the address.
  await list.locator('#top-period').click();
  const answer = page.waitForResponse(/top-students\?term_id=/);
  await page.getByRole('option').nth(1).click();
  await answer;
  await expect(page).toHaveURL(/top=\d+/);
  await expect(rows.first()).toContainText('€');

  await rows.nth(1).getByRole('button', { name: 'Dar una insignia' }).click();
  // The dialog says whose badge it is.
  const title = await dialog.getByRole('heading').innerText();
  const student = title.replace('Dar una insignia a ', '');
  await choose(page, dialog.getByLabel('Insignia'), name);
  await dialog.getByLabel('Nota').fill('Gracias por estar siempre');
  await dialog.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText('Insignia entregada')).toBeVisible();

  await list.locator('tbody').getByRole('link', { name: student }).click();
  await page.getByRole('tab', { name: 'Insignias' }).click();
  await expect(page.getByTestId('student-badges').getByText(name)).toBeVisible();
});
