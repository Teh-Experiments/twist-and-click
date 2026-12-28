import { expect, Page, test } from '@playwright/test';
import { join } from 'node:path';
import { login, logout, unique } from './helpers';

/** The example school's own clip: 8 seconds of H.264, small enough to be sent as it is. */
const CLIP = join(__dirname, '../../api/resources/demo/recap.mp4');

interface Dates {
  data: { id: number; can_add_recap: boolean; has_recap: boolean }[];
}

/** Picks the clip in the open dialog, writes the notes if it asks for them, and publishes. */
async function publish(page: Page, note?: string): Promise<void> {
  const dialog = page.getByRole('dialog');
  await dialog.getByTestId('recap-file').setInputFiles(CLIP);
  await expect(dialog.getByTestId('recap-preview')).toBeVisible();
  if (note) await dialog.getByLabel('Notas (opcional)').fill(note);
  await dialog.getByRole('button', { name: 'Publicar' }).click();
  await expect(dialog).toBeHidden({ timeout: 20_000 });
}

/** Seconds of the page's video, once the browser has read them from the server. */
const videoLength = (page: Page) =>
  page.locator('video').evaluate((v: HTMLVideoElement) => Math.round(v.duration) || 0);

test('a teacher adds the recap video of a class that ended, edits its notes and deletes both', async ({
  page,
}) => {
  await login(page, 'teacher');
  const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
  const res = await page.request.get(`/api/teacher/sessions?from=${day(-14)}&to=${day(0)}`);
  const date = ((await res.json()) as Dates).data.find((s) => s.can_add_recap && !s.has_recap)!;

  await page.goto(`/teacher/sessions/${date.id}`);
  await page.getByTestId('add-recap').click();
  const note = unique('Swingout');
  await publish(page, note);
  await expect(page.getByTestId('session-recap').getByText(note)).toBeVisible();
  await expect.poll(() => videoLength(page)).toBe(8);

  await page.getByRole('button', { name: 'Editar las notas' }).click();
  await page.getByRole('dialog').getByLabel('Notas').fill(`${note} bis`);
  await page.getByRole('dialog').getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByTestId('session-recap').getByText(`${note} bis`)).toBeVisible();

  // The notes stay when the video goes.
  await page.getByRole('button', { name: 'Eliminar el vídeo' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Eliminar' }).click();
  await expect(page.locator('video')).toHaveCount(0);
  await expect(page.getByTestId('class-notes')).toHaveText(`${note} bis`);

  await page.getByRole('button', { name: 'Editar las notas' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Eliminar las notas' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /^Eliminar$/ })
    .click();
  await expect(page.getByTestId('add-recap')).toBeVisible();
});

test('a manager replaces a recap and the student of that class plays the new one', async ({
  page,
}) => {
  await login(page, 'student');
  const list = await (await page.request.get('/api/recaps')).json();
  const old = (
    list.data as { session_id: number; note: string | null; video_url: string | null }[]
  ).find((r) => r.video_url && r.note)!;

  await logout(page);
  await login(page, 'manager');
  await page.goto(`/manager/sessions/${old.session_id}`);
  await page.getByRole('button', { name: 'Cambiar el vídeo' }).click();
  await publish(page);
  await expect(page.getByText('Resumen publicado')).toBeVisible();
  // The notes it had go on with the new video.
  await expect(page.getByTestId('class-notes')).toHaveText(old.note!);

  await logout(page);
  await login(page, 'student');
  await expect(page.getByTestId('recaps-dot')).toBeVisible();
  await page.getByRole('link', { name: 'Resúmenes', exact: false }).first().click();
  await page.getByTestId('recap-card').filter({ hasText: 'Demo Manager' }).first().click();
  await expect(page.getByTestId('recap-until')).toContainText('El vídeo se puede ver hasta el');
  await expect.poll(() => videoLength(page)).toBe(8);
  const video = page.locator('video');
  await video.evaluate((v: HTMLVideoElement) => {
    v.muted = true;
    return v.play();
  });
  await expect
    .poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime), { timeout: 10_000 })
    .toBeGreaterThan(1);
});

test('the school writes only notes and a student of that class reads them', async ({ page }) => {
  await login(page, 'student');
  const { data } = (await (await page.request.get('/api/recaps')).json()) as {
    data: { session_id: number; note: string | null; video_url: string | null }[];
  };
  const date = data.find((r) => !r.video_url)!;
  await logout(page);

  await login(page, 'manager');
  await page.goto(`/manager/sessions/${date.session_id}`);
  await page.getByRole('button', { name: 'Editar las notas' }).click();
  const note = unique('Charleston');
  await page.getByRole('dialog').getByLabel('Notas').fill(`${note}\nPara casa: triple step`);
  await page.getByRole('dialog').getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByTestId('class-notes')).toContainText(note);
  await logout(page);

  await login(page, 'student');
  await page.goto('/student/recaps');
  await page.getByTestId('recap-card').filter({ hasText: note }).click();
  await expect(page.getByTestId('class-notes')).toContainText('Para casa: triple step');
  await expect(page.locator('video')).toHaveCount(0);
});

test('recaps are under More on a phone @phone', async ({ page }) => {
  await login(page, 'student');
  await page.getByTestId('more-tab').click();
  await page
    .getByRole('dialog')
    .getByRole('link', { name: /Resúmenes/ })
    .click();
  await expect(page).toHaveURL(/\/student\/recaps$/);
  await expect(page.getByTestId('recap-card').first()).toBeVisible();
});
