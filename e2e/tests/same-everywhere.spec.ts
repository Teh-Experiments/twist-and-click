import { expect, Page, test } from '@playwright/test';
import { addToClass, day, login, send, unique } from './helpers';

/** What works the same on every screen, tried on one or two of them. */

const question = (page: Page) => page.getByRole('dialog', { name: '¿Salir sin guardar?' });

for (const where of ['', '@phone ']) {
  test(`${where}a window with changes asks before it closes, and only then`, async ({ page }) => {
    await login(page, 'manager');
    // Through the app, so that Back has a page to go to.
    await page.goto('/manager/events');
    if (where) await page.getByRole('button', { name: 'Más' }).click();
    await page.getByRole('link', { name: 'Escuela' }).click();
    await page.getByRole('tab', { name: 'Salas' }).click();
    const name = unique('Sala');
    const add = page.getByRole('button', { name: 'Nueva sala' });
    const room = page.getByRole('dialog', { name: /sala$/ });

    // As it was: it just closes, by any way out.
    await add.click();
    await expect(room).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(room).toHaveCount(0);
    await add.click();
    await room.getByRole('button', { name: 'Cerrar' }).click();
    await expect(room).toHaveCount(0);

    // With something typed: Escape, the X, a tap outside and the browser's Back ask.
    await add.click();
    await room.getByLabel('Nombre').fill(name);
    const ways = [
      () => page.keyboard.press('Escape'),
      () => room.getByRole('button', { name: 'Cerrar' }).click(),
      () => page.mouse.click(5, 5),
      () => page.goBack({ waitUntil: 'commit' }).catch(() => null),
    ];
    for (const leave of ways) {
      await leave();
      await question(page).getByRole('button', { name: 'Seguir editando' }).click();
      await expect(question(page)).toHaveCount(0);
      await expect(room.getByLabel('Nombre')).toHaveValue(name);
      await expect(page).toHaveURL(/tab=rooms/);
      // A person takes longer than this between two presses on the same spot.
      await page.waitForTimeout(450);
    }
    await room.getByRole('button', { name: 'Guardar' }).click();
    await expect(room).toHaveCount(0);

    // Deleting asks on top, and "no" goes back to what was typed.
    await page.getByRole('main').getByRole('button', { name }).click();
    await room.getByLabel('Capacidad').fill('33');
    await room.getByRole('button', { name: 'Eliminar' }).click();
    const sure = page.getByRole('dialog', { name: '¿Eliminar esta sala?' });
    await sure.getByRole('button', { name: 'Cancelar' }).click();
    await expect(sure).toHaveCount(0);
    await expect(room.getByLabel('Capacidad')).toHaveValue('33');
    await room.getByRole('button', { name: 'Eliminar' }).click();
    await sure.getByRole('button', { name: 'Eliminar' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('main').getByText(name)).toHaveCount(0);
  });
}

test('a page with changes asks before it is left, and stays where it was', async ({ page }) => {
  await login(page, 'manager');
  await page.goto('/manager/events');
  await page.getByRole('main').locator('a[href$="events/new"]').first().click();
  await expect(page).toHaveURL(/\/events\/new/);
  const title = page.getByLabel('Nombre', { exact: true });
  await title.fill('Fiesta');
  const calendar = page.getByRole('navigation').getByRole('link', { name: 'Calendario' });
  await calendar.click();
  await question(page).getByRole('button', { name: 'Seguir editando' }).click();
  await expect(question(page)).toHaveCount(0);
  await expect(page).toHaveURL(/\/events\/new/);
  await expect(title).toHaveValue('Fiesta');
  // The browser's Back asks too, and staying doesn't lose its place in the history.
  for (let i = 0; i < 2; i++) {
    // A person takes longer than this between two presses on the same spot.
    await page.waitForTimeout(450);
    await page.goBack({ waitUntil: 'commit' }).catch(() => null);
    await question(page).getByRole('button', { name: 'Seguir editando' }).click();
    await expect(question(page)).toHaveCount(0);
    await expect(page).toHaveURL(/\/events\/new/);
  }
  await calendar.click();
  await question(page).getByRole('button', { name: 'Salir sin guardar' }).click();
  await expect(page).toHaveURL(/\/calendar/);
  await page.goBack();
  await expect(page).toHaveURL(/\/events\/new/);
  await page.goBack();
  await expect(page).toHaveURL(/\/manager\/events$/);
});

test('going back to a page finds its filters as they were', async ({ page }) => {
  await login(page, 'manager');
  await page.goto('/manager/enrolments');
  const only = page.getByRole('switch', { name: 'Solo desequilibradas' });
  await only.click();
  await expect(page).toHaveURL(/unbalanced=/);
  await page.getByRole('navigation').getByRole('link', { name: 'Calendario' }).click();
  await expect(page).toHaveURL(/\/calendar/);
  await page.goBack();
  await expect(only).toBeChecked();
});

/**
 * A student who missed the last three dates of their class, so "Who may be
 * leaving" has someone: on many days of the year nobody in the example school is.
 */
async function addDrifter(page: Page): Promise<void> {
  type Held = {
    id: number;
    term_id: number;
    starts_at: string;
    status: string;
    class: { id: number };
  };
  const res = await page.request.get(`/api/manager/sessions?from=${day(-50)}&to=${day(0)}`);
  const { data } = (await res.json()) as { data: Held[] };
  const held = data.filter((s) => s.status === 'scheduled' && Date.parse(s.starts_at) < Date.now());
  const classOf = (s: Held) => held.filter((other) => other.class.id === s.class.id);
  const missed = classOf(held.find((s) => classOf(s).length >= 3)!).slice(-3);
  const terms = [...new Set(missed.map((s) => s.term_id))];
  const id = await addToClass(page, unique('Abel'), missed[0].class.id, terms);
  for (const s of missed) await send(page, 'POST', `sessions/${s.id}/absences`, { user_id: id });
}

test('"I got in touch" can be undone from its message', async ({ page }) => {
  await login(page, 'manager');
  await addDrifter(page);
  await page.reload();
  const card = page.getByTestId('drifting');
  const people = card.getByTestId('drifter');
  await expect(people.first()).toBeVisible();
  const name = (await people.first().getByRole('link').first().innerText()).trim();
  const mine = people.filter({ has: page.getByRole('link', { name, exact: true }) });
  await mine.getByRole('button', { name: 'Ya he contactado' }).click();
  await expect(mine).toHaveCount(0);
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect(mine).toHaveCount(1);
});

test('a page about something that is gone says so, with the way back', async ({ page }) => {
  await login(page, 'manager');
  await page.goto('/manager/students/999999');
  await expect(page.getByTestId('gone')).toBeVisible();
  await page.getByRole('main').getByRole('link').first().click();
  await expect(page).toHaveURL(/\/manager\/students$/);
});

test('without email set up, the box to tell people says who will hear of it', async ({ page }) => {
  await page.route('**/api/session', async (route) => {
    const answer = await route.fetch();
    const body = await answer.json();
    if (body.school) body.school.mail_configured = false;
    await route.fulfill({ response: answer, json: body });
  });
  await login(page, 'manager');
  await page.goto('/manager/calendar');
  await page.getByRole('button', { name: 'Semana siguiente' }).click();
  await page.locator('app-session-block a').filter({ visible: true }).first().click();
  await page.getByRole('button', { name: 'Más', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Cancelar esta clase' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('checkbox')).toBeVisible();
  await expect(dialog).toContainText('correo de la escuela');
});
