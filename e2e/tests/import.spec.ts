import { expect, test } from '@playwright/test';
import { DEMO, login, unique } from './helpers';
import { passwordLink } from './mailbox';

test('a manager imports students from a spreadsheet and invites them', async ({ page }) => {
  const name = unique('Berta');
  const code = name.split(' ').pop();
  const rows = [
    'Nombre;Apellidos;Correo;Teléfono',
    `${name};Núñez;berta-${code}@example.com;600 111 222`,
    `Omar;${code};omar-${code}@example.com;`,
    `Demo;Student;${DEMO.student.email};`,
    'Sin correo;;;',
  ];
  await login(page, 'manager');
  await page.goto('/manager/students');
  await page.getByRole('button', { name: 'Importar' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Archivo CSV').setInputFiles({
    name: 'alumnos.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(rows.join('\r\n')),
  });

  // The columns are recognised by their headers, and the preview joins name and surname.
  await expect(dialog.getByRole('cell', { name: `${name} Núñez` })).toBeVisible();
  await expect(dialog.getByText('2 alumnos listos para importar')).toBeVisible();
  await expect(dialog.getByText('1 ya estaba en la aplicación')).toBeVisible();
  await expect(
    dialog.getByText('1 fila con el nombre o el correo vacío o no válido'),
  ).toBeVisible();
  const invite = dialog.getByLabel(/Enviar a cada alumno nuevo una invitación/);
  await invite.click();
  await expect(invite).toBeChecked();
  await dialog.getByRole('button', { name: 'Importar 2' }).click();
  await expect(dialog.getByText('2 alumnos creados.')).toBeVisible();
  await expect(dialog.getByText('1 ya estaba en la aplicación')).toBeVisible();
  await expect(dialog.getByText('2 invitaciones de camino.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Cerrar' }).last().click();
  await expect(dialog).toBeHidden();

  await page.getByRole('searchbox').fill(`berta-${code}`);
  await page
    .getByRole('link', { name: `${name} Núñez` })
    .first()
    .click();
  await expect(page.getByTestId('contact')).toContainText('600 111 222');
  await expect(page.getByText('Invitación pendiente')).toBeVisible();

  // Each invitation opens the page to choose a password.
  await page.goto(await passwordLink(`omar-${code}@example.com`));
  await expect(page.getByText(`omar-${code}@example.com`)).toBeVisible();
});
