import { expect, test } from '@playwright/test';
import { choose, login } from './helpers';

test('a student answers who is interested in their post on the bulletin board', async ({
  page,
}) => {
  await login(page, 'student');
  await page.getByTestId('board-asks').getByRole('link', { name: 'Ver quién' }).click();
  await expect(page).toHaveURL(/\/student\/board$/);

  // Someone they were interested in said yes: their address is there.
  await expect(page.getByTestId('contacts').getByRole('link')).toHaveAttribute('href', /^mailto:/);

  const mine = page.getByTestId('own-post');
  const menu = page.getByRole('navigation', { name: 'Menú' }).first();
  await expect(menu.getByTestId('board-dot')).toBeVisible();
  await expect(mine.getByTestId('interested')).toContainText('student@example.com');
  await mine.getByRole('button', { name: 'Sí, darle mi correo' }).click();
  await expect(mine.getByTestId('shared-with')).toBeVisible();
  await expect(mine.getByTestId('interested')).toBeHidden();
  await expect(menu.getByTestId('board-dot')).toBeHidden();
});

test('a student looks for a group in a style danced alone, on any day', async ({ page }) => {
  await login(page, 'student');
  await page.goto('/student/board');
  const mine = page.getByTestId('own-post');
  await expect(mine.first()).toBeVisible();
  const before = await mine.count();

  await page.getByRole('button', { name: 'Nuevo anuncio' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByText('Gente con quien practicar').click();
  await choose(page, dialog.getByLabel('Estilo de baile'), 'Solo jazz');
  await choose(page, dialog.getByLabel('¿A quién buscas?'), 'A varias personas, un grupo');
  await expect(dialog.getByRole('button', { name: 'Sin preferencia', pressed: true })).toHaveCount(
    2,
  );
  await dialog.getByRole('button', { name: 'Crear una coreografía' }).click();
  await dialog.getByRole('button', { name: 'Poner en el tablón' }).click();
  await expect(dialog).toBeHidden();

  await expect(mine).toHaveCount(before + 1);
  await expect(mine.first()).toContainText('Solo jazz · Cualquier nivel');
  await expect(mine.first()).toContainText('Cualquier día · Cualquier hora');
  await expect(mine.first()).toContainText('Busca a varias personas');
  await mine.first().getByRole('button', { name: 'Quitar' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Quitar' }).click();
  await expect(mine).toHaveCount(before);
});

test('a student filters the board by kind of post', async ({ page }) => {
  await login(page, 'student');
  await page.goto('/student/board');
  const together = page.getByTestId('posts-class');
  const practice = page.getByTestId('posts-practice');
  await expect(together).toBeVisible();
  await expect(practice).toBeVisible();

  const kinds = page.getByRole('group', { name: 'Tipo de anuncio' });
  await kinds.getByRole('button', { name: 'Para practicar juntos' }).click();
  await expect(together).toBeHidden();
  await expect(practice).toBeVisible();
  await kinds.getByRole('button', { name: 'Para apuntarse juntos' }).click();
  await expect(together).toBeVisible();
  await expect(practice).toBeHidden();
  await kinds.getByRole('button', { name: 'Todos los anuncios' }).click();
  await expect(practice).toBeVisible();
});

test('a student posts by choosing options, takes it down, and says a post interests them', async ({
  page,
}) => {
  await login(page, 'student');
  await page.goto('/student/board');
  const mine = page.getByTestId('own-post');
  await expect(mine).toHaveCount(1);

  await page.getByRole('button', { name: 'Nuevo anuncio' }).click();
  const dialog = page.getByRole('dialog');
  // Nothing to write in: only options.
  await expect(dialog.locator('input, textarea')).toHaveCount(0);
  await choose(page, dialog.getByLabel('Clase', { exact: true }), 0);
  await choose(page, dialog.getByLabel('¿Qué bailas?'), 'Leader, busca follower');
  await dialog.getByRole('button', { name: 'Poner en el tablón' }).click();
  await expect(dialog).toBeHidden();
  await expect(mine).toHaveCount(2);

  await mine.first().getByRole('button', { name: 'Quitar' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Quitar' }).click();
  await expect(mine).toHaveCount(1);

  const post = page.getByTestId('posts-class').getByTestId('board-post').first();
  await post.getByRole('button', { name: 'Me interesa', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Sí, avisar' }).click();
  await expect(post).toContainText('Esperando su respuesta');
  await post.getByRole('button', { name: 'Ya no me interesa' }).click();
  await expect(post.getByRole('button', { name: 'Me interesa', exact: true })).toBeVisible();
});
