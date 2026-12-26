import { expect, test } from '@playwright/test';
import { day, login } from './helpers';

test('the school notes an absence, and the student uses the recovery it gives', async ({
  page,
}) => {
  await login(page, 'manager');
  // Far enough away for the notice to be in time, whatever the school's hours are.
  const res = await page.request.get(`/api/manager/sessions?from=${day(4)}&to=${day(12)}`);
  const { data } = (await res.json()) as { data: { id: number; status: string }[] };
  const date = data.find((s) => s.status === 'scheduled')!;
  await page.goto(`/manager/sessions/${date.id}`);
  const coming = page.getByRole('listitem').filter({
    has: page.getByRole('button', { name: 'Anotar ausencia' }),
  });
  const name = await coming.first().getByRole('link').innerText();
  await coming.first().getByRole('button', { name: 'Anotar ausencia' }).click();
  const away = page.locator('section', { hasText: 'No vienen' }).last().getByRole('listitem');
  const row = away.filter({ hasText: name });
  await expect(row).toContainText('Avisó a tiempo · anotada por la escuela');

  await row.getByRole('link', { name }).click();
  await expect(page.getByRole('heading', { name })).toBeVisible();
  const available = page.getByText(/^Recuperaciones disponibles: \d+$/);
  const before = Number((await available.innerText()).split(': ')[1]);
  expect(before).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Marcar una como usada' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Nota').fill('Vino a Balboa');
  await dialog.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText('Recuperación marcada como usada')).toBeVisible();
  const used = page.getByTestId('recoveries-used').getByRole('listitem');
  await expect(used.filter({ hasText: 'Vino a Balboa' })).toHaveCount(1);
  await expect(available).toHaveText(`Recuperaciones disponibles: ${before - 1}`);

  await used.filter({ hasText: 'Vino a Balboa' }).getByRole('button', { name: 'Deshacer' }).click();
  await expect(page.getByText('Recuperación devuelta')).toBeVisible();
  await expect(available).toHaveText(`Recuperaciones disponibles: ${before}`);

  // The student comes after all: the absence goes, and its recovery with it.
  await page.goto(`/manager/sessions/${date.id}`);
  await row.getByRole('button', { name: 'Quitar ausencia' }).click();
  await dialog.getByRole('button', { name: 'Quitar ausencia' }).click();
  // By their own link: a partner's row names them too.
  await expect(coming.filter({ has: page.getByRole('link', { name }) })).toHaveCount(1);
});

test('@phone a teacher marks who did not come, and undoes it', async ({ page }) => {
  await login(page, 'teacher');
  const recent = page.locator('section', { hasText: 'Últimos 7 días' }).last();
  await recent.getByTestId('teacher-session').first().click();
  await expect(page).toHaveURL(/\/teacher\/sessions\/\d+$/);

  const came = page.getByRole('listitem').filter({
    has: page.getByRole('button', { name: /^No vino: / }),
  });
  await expect(came.first()).toBeVisible();
  const before = await came.count();
  await came
    .first()
    .getByRole('button', { name: /^No vino: / })
    .click();
  await expect(came).toHaveCount(before - 1);
  const missed = page.locator('section', { hasText: 'No vinieron' }).last();
  await expect(missed.getByText('No vino, sin avisar').first()).toBeVisible();

  const undo = missed.locator('button:enabled', { hasText: 'Deshacer' });
  const marked = await undo.count();
  await undo.first().click();
  await expect(undo).toHaveCount(marked - 1);
  await expect(came).toHaveCount(before);
});
