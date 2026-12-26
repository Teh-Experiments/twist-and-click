import { expect, test } from '@playwright/test';
import { login } from './helpers';

test('a manager gives a discipline its own colour and the calendar uses it', async ({ page }) => {
  await login(page, 'manager');
  await page.goto('/manager/setup');
  const card = page.getByTestId('discipline').first();
  const name = (await card.locator('.font-display').first().textContent())!.trim();
  const icon = card.locator('.tint').first();
  const before = await icon.evaluate((e) => getComputedStyle(e).backgroundColor);

  await card.getByRole('button', { name: `Editar: ${name}` }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('radio', { name: 'Automático' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await dialog.getByLabel('Código del color (#RRGGBB)').fill('#0F766E');
  await expect(dialog.getByRole('radio', { name: 'Otro color' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await dialog.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialog).toBeHidden();

  // The pastel follows the new colour, at the same light shade.
  await expect(icon).toHaveAttribute('style', /--tint: #0f766e/);
  const after = await icon.evaluate((e) => getComputedStyle(e).backgroundColor);
  expect(after).not.toBe(before);
  expect(after).toMatch(/^oklch\(0\.925 /);

  await page.goto('/manager/calendar');
  const block = page.locator('.discipline-tone', { hasText: name }).first();
  await expect(block).toHaveAttribute('style', /--tint: #0f766e/);

  // Back to automatic, as the other tests expect.
  await page.goto('/manager/setup');
  await card.getByRole('button', { name: `Editar: ${name}` }).click();
  await dialog.getByRole('radio', { name: 'Automático' }).click();
  await dialog.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialog).toBeHidden();
  await expect(icon).not.toHaveAttribute('style', /#0f766e/);
});
