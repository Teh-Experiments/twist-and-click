import { expect, test } from '@playwright/test';
import { login, logout } from './helpers';

test('a teacher sees their day and their classes in the calendar, nothing else', async ({
  page,
}) => {
  await login(page, 'teacher');
  await expect(page.getByRole('heading', { name: 'Hoy', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Alumnos' })).toHaveCount(0);

  await page.goto('/teacher/calendar');
  await expect(page.getByText('Ves las clases que impartes.')).toBeVisible();

  // The managers' pages send a teacher back home.
  await page.goto('/manager/students');
  await expect(page).toHaveURL(/\/teacher$/);
});

test('a teacher says they cannot teach a class, and the manager sorts it out', async ({ page }) => {
  await login(page, 'teacher');
  const next = page.locator('section', { hasText: 'Próximos 7 días' }).last();
  await next.getByTestId('teacher-session').last().click();
  await expect(page).toHaveURL(/\/teacher\/sessions\/\d+$/);
  const id = page.url().split('/').pop();

  // What a student told them, and taking it back.
  await page.getByRole('button', { name: 'Anotar ausencia' }).first().click();
  const undo = page.locator('button:enabled', { hasText: 'Deshacer' });
  await undo.click();
  await expect(undo).toHaveCount(0);

  await page.getByRole('button', { name: 'No puedo dar esta clase' }).click();
  await page.getByLabel('Nota para la escuela (opcional)').fill('Tengo fiebre');
  await page.getByRole('button', { name: 'Avisar a la escuela' }).click();
  await expect(page.getByTestId('cannot-teach')).toContainText('Tengo fiebre');
  await logout(page);

  await login(page, 'manager');
  await page
    .getByRole('link', { name: /no puede dar la clase/ })
    .first()
    .click();
  await expect(page).toHaveURL(new RegExp(`/manager/sessions/${id}$`));
  const notice = page.getByTestId('teacher-away');
  await expect(notice).toContainText('Tengo fiebre');
  await notice.getByRole('button', { name: 'Marcar como resuelto' }).click();
  await expect(notice).toContainText('Resuelto');

  // Someone without an account takes over that day.
  await page.getByRole('button', { name: 'Más' }).click();
  await page.getByRole('menuitem', { name: 'Cambiar quién la da, solo este día' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('Ha avisado de que no puede')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Elige a alguien' })).toBeDisabled();
  await dialog.getByLabel('Alguien sin cuenta (opcional)').fill('Zoe Prado');
  await dialog.getByRole('button', { name: 'Cambiar este día' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId('own-teachers')).toContainText('Solo este día, con Zoe Prado');
  await logout(page);

  await login(page, 'teacher');
  await page.goto(`/teacher/sessions/${id}`);
  await expect(page.getByTestId('cannot-teach')).toContainText('La da Zoe Prado.');
  await expect(page.getByRole('button', { name: 'Sí puedo darla' })).toHaveCount(0);
  await logout(page);

  // The usual teacher again.
  await login(page, 'manager');
  await page.goto(`/manager/sessions/${id}`);
  await page.getByRole('button', { name: 'Volver a lo habitual' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Volver a lo habitual' }).click();
  await expect(page.getByTestId('own-teachers')).toHaveCount(0);
});
