import { expect, test } from '@playwright/test';
import { day, login, unique } from './helpers';

test('@phone a double click on a list touches one person, not the next one too', async ({
  page,
}) => {
  await login(page, 'manager');
  const res = await page.request.get(`/api/manager/sessions?from=${day(4)}&to=${day(12)}`);
  const { data } = (await res.json()) as { data: { id: number; status: string }[] };
  const date = data.find((s) => s.status === 'scheduled')!;
  await page.goto(`/manager/sessions/${date.id}`);
  const note = page.getByRole('button', { name: 'Anotar ausencia' });
  await expect(note.first()).toBeVisible();
  const coming = await note.count();
  const undo = page.getByRole('button', { name: 'Quitar ausencia' });
  const away = await undo.count();
  const name = (await note.first().getAttribute('aria-label'))!.replace('Anotar ausencia: ', '');
  // The mouse only reaches what is on the screen, and an iPhone's is shorter.
  await note.first().evaluate((button) => button.scrollIntoView({ block: 'center' }));
  const { x, y, width, height } = (await note.first().boundingBox())!;
  const at = [x + width / 2, y + height / 2] as const;
  await page.mouse.click(...at);
  // Impatient taps, while the list closes up under the finger.
  for (let i = 0; i < 6; i++) {
    await page.waitForTimeout(120);
    await page.mouse.click(...at);
  }
  await expect(note).toHaveCount(coming - 1);
  await page.waitForLoadState('networkidle');
  await expect(note).toHaveCount(coming - 1);
  await expect(undo).toHaveCount(away + 1);

  // As it was, for the other tests. Theirs: one the student gave is asked about first.
  await page.getByRole('button', { name: `Quitar ausencia: ${name}`, exact: true }).click();
  await expect(note).toHaveCount(coming);
});

test('Enter pressed again and again in a window saves once', async ({ page }) => {
  await login(page, 'manager');
  await page.goto('/manager/setup?tab=rooms');
  let saved = 0;
  page.on('request', (r) => {
    if (r.method() === 'POST' && r.url().endsWith('/api/manager/rooms')) saved++;
  });
  const name = unique('Sala');
  await page.getByRole('button', { name: 'Nueva sala' }).click();
  await page.getByRole('dialog').getByLabel('Nombre').fill(name);
  for (let i = 0; i < 4; i++) await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('main').getByText(name)).toHaveCount(1);
  expect(saved).toBe(1);
});
