import { expect, Page, test } from '@playwright/test';
import { day, login, logout } from './helpers';

test('@phone a student moves around with the bottom bar', async ({ page }) => {
  await login(page, 'student');
  const bar = page.getByRole('navigation').last();
  await bar.getByRole('link', { name: 'Clases' }).click();
  await expect(page).toHaveURL(/\/student\/classes/);
  // Events, absences and the profile are under More.
  await bar.getByRole('button', { name: 'Más' }).click();
  await page.getByRole('link', { name: /Eventos/ }).click();
  await expect(page).toHaveURL(/\/student\/events/);
  await bar.getByRole('button', { name: 'Más' }).click();
  await page.getByRole('link', { name: 'Mis ausencias' }).click();
  await expect(page).toHaveURL(/\/student\/absences/);
  await bar.getByRole('button', { name: 'Más' }).click();
  await page.getByRole('link', { name: 'Mi perfil' }).click();
  await expect(page).toHaveURL(/\/profile/);
});

test('@phone a section opens at its top, from the bar and from the More sheet', async ({
  page,
}) => {
  await login(page, 'student');
  const bar = page.getByRole('navigation').last();
  const height = () => page.evaluate(() => Math.round(scrollY));
  const goDown = async () => {
    await expect(async () => {
      await page.evaluate(() => scrollTo(0, 600));
      expect(await height()).toBeGreaterThan(300);
    }).toPass();
  };
  await goDown();
  await bar.getByRole('link', { name: 'Clases' }).click();
  await expect(page).toHaveURL(/\/student\/classes/);
  await expect.poll(height).toBe(0);
  await expect(page.getByTestId('class-card').first()).toBeVisible();

  // The sheet keeps the page still, and puts it back where it was as it closes.
  const sheet = page.getByRole('dialog');
  await goDown();
  await bar.getByRole('button', { name: 'Más' }).click();
  await sheet.getByRole('link', { name: 'Mi perfil' }).click();
  await expect(page).toHaveURL(/\/profile/);
  await expect(sheet).toBeHidden();
  await expect(page.locator('html')).not.toHaveClass(/cdk-global-scrollblock/);
  await expect.poll(height).toBe(0);
});

test('@phone a class page shows the partner before the dates', async ({ page }) => {
  await login(page, 'student');
  await page.goto('/student/classes');
  await page.getByRole('link', { name: 'Fechas y estadísticas' }).first().click();
  const top = async (id: string | RegExp) => (await page.getByTestId(id).first().boundingBox())!.y;
  await expect(page.getByTestId('partner-card')).toBeVisible();
  // Until the term's first class is held there are no figures, only the day it starts.
  if (!(await page.getByTestId('starts').isVisible())) {
    expect(await top('class-stats')).toBeLessThan(await top('partner-card'));
  }
  // After the term's last class only the dates already held are left.
  expect(await top('partner-card')).toBeLessThan(await top(/^(upcoming|held)-dates$/));
});

/** Nothing on the screen is wider than the phone, which would make the whole page slide. */
async function fitsThePhone(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle');
  const wider = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(wider, page.url()).toBeLessThanOrEqual(0);
}

test('@phone a manager moves around, and every section fits the screen', async ({ page }) => {
  await login(page, 'manager');
  await fitsThePhone(page);
  const bar = page.getByRole('navigation').last();
  for (const [name, path] of [
    ['Calendario', 'calendar'],
    ['Alumnos', 'students'],
  ]) {
    await bar.getByRole('link', { name }).click();
    await expect(page).toHaveURL(new RegExp(`/manager/${path}`));
    await fitsThePhone(page);
  }
  for (const [name, path] of [
    ['Inscripciones', 'enrolments'],
    ['Eventos', 'events'],
    ['Estadísticas', 'stats'],
    ['Escuela', 'setup'],
    ['Ajustes', 'settings'],
  ]) {
    await bar.getByRole('button', { name: 'Más' }).click();
    await page.getByRole('dialog').getByRole('link', { name }).click();
    await expect(page).toHaveURL(new RegExp(`/manager/${path}`));
    await fitsThePhone(page);
  }
});

// Spanish is what the other tests read; French and German have longer words.
for (const language of ['fr', 'de']) {
  test(`@phone every tab of a student, the school and the settings fits, in ${language}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await login(page, 'manager');
    await page.evaluate((lang) => localStorage.setItem('tc.lang', lang), language);
    const { data } = await (await page.request.get('/api/manager/students')).json();
    for (const path of [`students/${data[0].id}`, 'setup', 'settings']) {
      await page.goto(`/manager/${path}`);
      await expect(page.locator('html')).toHaveAttribute('lang', language);
      const tabs = page.getByRole('main').getByRole('tab');
      await expect(tabs.first()).toBeVisible();
      for (const tab of await tabs.all()) {
        // The tabs slide along as they are chosen, so the next one can come under a finger that
        // has just tapped there: a tap that quick is dropped (SteadyPressService), and they tap again.
        await expect(async () => {
          await tab.click();
          await expect(tab).toHaveAttribute('aria-selected', 'true', { timeout: 500 });
        }).toPass();
        await fitsThePhone(page);
      }
    }
  });
}

test('@phone a manager opens a class from the calendar and notes an absence', async ({ page }) => {
  await login(page, 'manager');
  // A class of next week with people in it: other tests add classes that have nobody.
  const today = new Date(day(0)).getUTCDay() || 7;
  const week = `from=${day(8 - today)}&to=${day(14 - today)}`;
  const { data } = await (await page.request.get(`/api/manager/sessions?${week}`)).json();
  const date: { id: number; date: string } = data.find(
    (s: { status: string; counts: { coming: number } }) =>
      s.status === 'scheduled' && s.counts.coming > 1,
  );
  await page.goto('/manager/calendar');
  await page.getByRole('button', { name: 'Semana siguiente' }).click();
  // A phone shows one day at a time, from Monday on.
  const days = page.locator('app-day-strip').getByRole('tab');
  await days.nth((new Date(date.date).getUTCDay() || 7) - 1).click();
  const block = page.locator(`app-session-block a[href$="/sessions/${date.id}"]`);
  await block.filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/manager\/sessions\/\d+$/);
  await fitsThePhone(page);
  const note = page.getByRole('button', { name: 'Anotar ausencia' });
  await expect(note.first()).toBeVisible();
  const coming = await note.count();
  const name = (await note.first().getAttribute('aria-label'))!.replace('Anotar ausencia: ', '');
  await note.first().click();
  await expect(note).toHaveCount(coming - 1);
  // Theirs: one that the student gave is asked about first.
  await page.getByRole('button', { name: `Quitar ausencia: ${name}`, exact: true }).click();
  await expect(note).toHaveCount(coming);
});

test('@phone a teacher moves around with the bottom bar', async ({ page }) => {
  await login(page, 'teacher');
  await fitsThePhone(page);
  const bar = page.getByRole('navigation').last();
  for (const [name, path] of [
    ['Calendario', 'calendar'],
    ['Eventos', 'events'],
  ]) {
    await bar.getByRole('link', { name }).click();
    await expect(page).toHaveURL(new RegExp(`/teacher/${path}`));
    await fitsThePhone(page);
  }
});

/** The narrowest phones in use: 320 points, also what a page zoomed to 400% has left. */
const NARROW = { width: 320, height: 640 };

for (const [role, paths] of Object.entries({
  student: ['', '/classes', '/spots', '/events', '/progress', '/absences', '/recaps'],
  manager: [
    ...['', '/calendar', '/students', '/enrolments', '/enrolments/term-change', '/events'],
    ...['/events/new', '/stats', '/setup'],
    ...['rules', 'recaps', 'appearance', 'email', 'managers', 'system'].map(
      (section) => `/settings?section=${section}`,
    ),
  ],
  teacher: ['', '/calendar', '/events'],
})) {
  test(`@phone every section of a ${role} fits the narrowest phones`, async ({ page }) => {
    await page.setViewportSize(NARROW);
    await page.goto('/login');
    await fitsThePhone(page);
    await login(page, role as 'student' | 'manager' | 'teacher');
    for (const path of [...paths.map((p) => `/${role}${p}`), '/profile']) {
      await page.goto(path);
      await expect(page).toHaveURL((url) => url.href.endsWith(path));
      await fitsThePhone(page);
    }
  });
}

test('@phone an event with a name of one long word fits the screen', async ({ page }) => {
  const name = `Festival${'swing'.repeat(16)}${Date.now().toString(36)}`;
  await login(page, 'manager');
  await page.goto('/manager/events/new');
  await page.getByLabel('Nombre', { exact: true }).fill(name);
  await page.getByRole('button', { name: 'Añadir una fecha' }).click();
  await page.getByRole('button', { name: 'Publicar' }).click();
  await expect(page).toHaveURL(/\/manager\/events\/\d+$/);
  await fitsThePhone(page);
  await page.goto('/manager/calendar');
  await fitsThePhone(page);
  await logout(page);

  await page.setViewportSize(NARROW);
  // Their own page has it among the days to come.
  await login(page, 'student');
  await fitsThePhone(page);
  await page.goto('/student/events');
  await fitsThePhone(page);
  await page.getByRole('link', { name }).click();
  await expect(page.getByRole('heading', { name })).toBeVisible();
  await fitsThePhone(page);
});
