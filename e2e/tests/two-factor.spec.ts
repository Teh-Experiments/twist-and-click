import { createHmac } from 'node:crypto';
import { expect, Page, test } from '@playwright/test';
import { DEMO, login, logout } from './helpers';

/** The 6 digits an authenticator app shows for a key now, or for the half minute after. */
function appCode(key: string, later = 0): string {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bits = [...key].map((c) => letters.indexOf(c).toString(2).padStart(5, '0')).join('');
  const bytes = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
  const step = Buffer.alloc(8);
  step.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000) + later));
  const hash = createHmac('sha1', bytes).update(step).digest();
  const at = hash[19] & 15;
  return String((hash.readUInt32BE(at) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

/** The switch in Settings > School rules. */
async function allowStudents(page: Page, on: boolean): Promise<void> {
  await page.goto('/manager/settings');
  const allow = page.getByRole('switch', { name: 'Permitirlo a los alumnos' });
  await expect(allow).toBeChecked({ checked: !on });
  await allow.click();
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText('Cambios guardados')).toBeVisible();
}

test('a school allows two-step login, and lets a student who changed phone back in', async ({
  page,
}) => {
  const card = page.getByTestId('two-factor');
  // Off to begin with: students have nothing about it.
  await login(page, 'student');
  await page.goto('/profile');
  await expect(page.getByRole('heading', { name: 'Cambiar contraseña' })).toBeVisible();
  await expect(card).toHaveCount(0);
  await logout(page);

  await login(page, 'manager');
  await allowStudents(page, true);
  await logout(page);

  await login(page, 'student');
  await page.goto('/profile');
  await card.getByLabel('Contraseña actual').fill(DEMO.student.password);
  await card.getByRole('button', { name: 'Activar' }).click();
  const key = (await card.getByTestId('secret').innerText()).replace(/\s/g, '');
  await card.getByLabel('Código de la aplicación').fill(appCode(key));
  await card.getByRole('button', { name: 'Comprobar y activar' }).click();
  await expect(card.getByTestId('recovery-codes')).toBeVisible();
  await logout(page);

  // The school stops allowing it: the student keeps it and is asked for the code.
  await login(page, 'manager');
  await allowStudents(page, false);
  await logout(page);
  await page.goto('/login');
  await page.getByLabel('Correo electrónico').fill(DEMO.student.email);
  await page.getByLabel('Contraseña', { exact: true }).fill(DEMO.student.password);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  const code = page.getByLabel('Código de tu aplicación de autenticación');
  await code.fill('000000');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  // Each code works once, and the one of now turned it on: the next one is accepted early.
  await code.fill(appCode(key, 1));
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/\/student/);
  await logout(page);

  // Without the phone, the school turns it off for them.
  await login(page, 'manager');
  const found = await page.request.get(`/api/manager/students?search=${DEMO.student.email}`);
  await page.goto(`/manager/students/${(await found.json()).data[0].id}`);
  await page.getByRole('button', { name: 'Quitar acceso en dos pasos' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Quitar' }).click();
  await expect(page.getByText('Ya puede entrar solo con su contraseña.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Quitar acceso en dos pasos' })).toHaveCount(0);
  await logout(page);

  await login(page, 'student');
});
