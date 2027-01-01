import { expect, test } from '@playwright/test';
import { login } from './helpers';

test('a student looks at one of their classes and acts on a date there', async ({ page }) => {
  await login(page, 'student');
  await page.getByRole('navigation').first().getByRole('link', { name: 'Mis clases' }).click();
  const card = page.getByTestId('class-card').last();
  const name = (await card.getByRole('heading').textContent())!.trim();
  await card.getByRole('link', { name: 'Fechas y estadísticas' }).click();
  await expect(page).toHaveURL(/\/student\/classes\/\d+\?term=\d+/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);

  // The last of the dates shown is far enough away to take the notice back.
  const date = page.getByTestId('upcoming-dates').getByRole('listitem').last();
  // "I'll be away", in a test before this one, may have left a notice on it already.
  const cannotGo = date.getByRole('button', { name: 'No puedo ir' });
  const takeBack = date.getByRole('button', { name: 'Retirar aviso' });
  await expect(cannotGo.or(takeBack)).toBeVisible();
  if (await takeBack.isVisible()) await takeBack.click();
  const send = page.getByRole('dialog').getByRole('button', { name: 'Avisar' });
  // One button takes the place of the other: a press that quick is dropped (SteadyPressService).
  await expect(async () => {
    await cannotGo.click();
    await expect(send).toBeVisible({ timeout: 1000 });
  }).toPass();
  await send.click();
  await expect(date.getByText('No vas · recuperable')).toBeVisible();
  await date.getByRole('button', { name: 'Retirar aviso' }).click();
  await expect(date.getByRole('button', { name: 'No puedo ir' })).toBeVisible();

  // Another term of the same class, from its list of terms.
  const terms = page.getByTestId('class-terms').getByRole('link');
  const other = terms.and(page.locator(':not([aria-current])')).first();
  const term = (await other.getAttribute('href'))!.match(/term=\d+/)![0];
  // One with no class held yet has no figures: early in a term, none of a new class has.
  const held = /Bailadas: \d+ de \d+/.test(await other.innerText());
  await other.click();
  await expect(page).toHaveURL(new RegExp(`${term}$`));
  await expect(terms.and(page.locator(`[aria-current][href$="${term}"]`))).toHaveCount(1);
  await expect(page.getByTestId('class-stats')).toHaveCount(held ? 1 : 0);
});
