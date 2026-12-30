import { BrowserContext, expect, Page, test } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { lowContrast } from './contrast';
import { login, logout } from './helpers';
import { zipOf } from './zip';

/**
 * Every skin that ships with the app, light and dark, on the main screens: no
 * text under WCAG AA contrast. The skin is put on through the session the app
 * loads, as if the school had picked it in Settings > Appearance.
 */
const SHIPPED = join(__dirname, '../../api/resources/skins');
const SKINS = ['escenario', ...readdirSync(SHIPPED)];
const SCREENS = {
  student: [
    '/student',
    '/student/classes',
    '/student/progress',
    '/student/spots',
    '/student/absences',
    '/student/recaps',
    '/student/board',
  ],
  manager: [
    '/manager',
    '/manager/calendar',
    '/manager/students',
    '/manager/stats',
    '/manager/settings?section=appearance',
  ],
};

/** The styles the API makes from each skin.json, as Settings > Appearance gets them. */
const styles = new Map<string, string>();
async function stylesOf(page: Page, skin: string): Promise<string | null> {
  if (!styles.size) {
    await signIn(page, 'manager');
    const list = await (await page.request.get('/api/manager/skins')).json();
    for (const s of list.data) styles.set(s.id, s.css);
    await logout(page);
  }
  return styles.get(skin) ?? null;
}

async function wear(page: Page, skin: string, dark: boolean, accent?: string): Promise<void> {
  const css = await stylesOf(page, skin);
  // Without the entering animations, so nothing is half faded when it is measured.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript((d) => localStorage.setItem('tc.theme', d ? 'dark' : 'light'), dark);
  await page.route('**/api/session', async (route) => {
    const response = await route.fetch();
    const json = await response.json();
    if (json.school) Object.assign(json.school, { skin, skin_css: css });
    if (json.school && accent) json.school.accent_color = accent;
    await route.fulfill({ response, json });
  });
}

/** Each role logs in once: twelve logins in a row would hit the login rate limit. */
type Cookies = Awaited<ReturnType<BrowserContext['cookies']>>;
const sessions: Partial<Record<'student' | 'manager', Cookies>> = {};
async function signIn(page: Page, role: 'student' | 'manager'): Promise<void> {
  const saved = sessions[role];
  if (saved) {
    await page.context().addCookies(saved);
    return;
  }
  await login(page, role);
  await page.goto('about:blank');
  sessions[role] = await page.context().cookies();
}

/** What reads too faintly on each of a role's screens. */
async function faintText(page: Page, role: 'student' | 'manager', skin: string) {
  const found: Record<string, unknown[]> = {};
  for (const path of SCREENS[role]) {
    // Each screen loads once and settles before the next: leaving one that
    // is still loading sometimes kept 'networkidle' from ever coming.
    await page.goto(path);
    await expect(page.locator('html')).toHaveAttribute('data-skin', skin);
    await page.waitForLoadState('networkidle');
    // Not the login page, nor a screen still empty: those would read well too.
    await expect(page).toHaveURL(path);
    const { measured, faint } = await lowContrast(page);
    expect(measured, `texts on ${path}`).toBeGreaterThan(15);
    if (faint.length) found[path] = faint;
  }
  return found;
}

for (const skin of SKINS) {
  for (const dark of [false, true]) {
    for (const role of ['student', 'manager'] as const) {
      test(`${skin} ${dark ? 'dark' : 'light'}: ${role} screens read well`, async ({ page }) => {
        await wear(page, skin, dark);
        await signIn(page, role);
        expect(await faintText(page, role, skin)).toEqual({});
      });
    }
  }
}

for (const role of ['student', 'manager'] as const) {
  test(`a school with a pale yellow: ${role} screens read well`, async ({ page }) => {
    await wear(page, 'escenario', false, '#ffe600');
    await signIn(page, role);
    expect(await faintText(page, role, 'escenario')).toEqual({});
  });
}

test('the menu behind the user name sits on its own background', async ({ page }) => {
  await wear(page, 'twist-and-click', false);
  await signIn(page, 'manager');
  await page.goto('/manager');
  await page.getByRole('button', { name: 'manager@example.com' }).click();
  const menu = page.getByRole('menu');
  await expect(menu.getByRole('menuitem', { name: 'Cerrar sesión' })).toBeVisible();
  // An inline box paints only slivers of its background, leaving dark text on the dark sidebar.
  await expect(menu).not.toHaveCSS('display', 'inline');
  const { measured, faint } = await lowContrast(page);
  expect(measured).toBeGreaterThan(15);
  expect(faint).toEqual([]);
});

test('a manager adds a skin from a ZIP, the school wears it, and it can be removed', async ({
  page,
}) => {
  const font = readFileSync(
    join(
      __dirname,
      '../../web/node_modules/@fontsource-variable/unbounded/files/unbounded-latin-wght-normal.woff2',
    ),
  );
  const manifest = {
    format: 1,
    id: 'e2e-neon',
    name: 'Neon de prueba',
    fonts: {
      titles: 'Glow',
      families: { Glow: { files: [{ file: 'glow.woff2', weight: '200 900' }] } },
    },
    light: { brand: '#c2185b', stage: '#1a0010' },
    dark: { stage: '#3a0a24' },
  };
  await signIn(page, 'manager');
  await page.goto('/manager/settings?section=appearance');
  const html = page.locator('html');
  const card = page.getByRole('radio', { name: 'Neon de prueba' });

  // Something that is not a skin says why, and changes nothing.
  const upload = page.getByTestId('skin-zip');
  await upload.setInputFiles({
    name: 'x.zip',
    mimeType: 'application/zip',
    buffer: zipOf({ 'a.txt': Buffer.from('a') }),
  });
  await expect(page.getByText('No contiene ningún skin.json.')).toBeVisible();

  await upload.setInputFiles({
    name: 'neon.zip',
    mimeType: 'application/zip',
    buffer: zipOf({
      'neon/skin.json': Buffer.from(JSON.stringify(manifest)),
      'neon/fonts/glow.woff2': font,
    }),
  });
  await expect(card).toHaveAttribute('aria-checked', 'true');
  await expect(html).toHaveAttribute('data-skin', 'e2e-neon');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText('Cambios guardados')).toBeVisible();

  // After a reload the whole app wears it, its own font file included, under the release's CSP.
  await page.reload();
  await expect(html).toHaveAttribute('data-skin', 'e2e-neon');
  await expect(card).toHaveAttribute('aria-checked', 'true');
  const worn = await page.evaluate(async () => {
    const faces = await document.fonts.load("700 20px 'e2e-neon Glow'");
    return {
      font: faces.map((f) => f.status),
      stage: getComputedStyle(document.documentElement).getPropertyValue('--stage').trim(),
    };
  });
  expect(worn).toEqual({ font: ['loaded'], stage: '#1a0010' });

  await page.getByRole('button', { name: 'Quitar Neon de prueba' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Eliminar' }).click();
  await expect(card).toHaveCount(0);
  await expect(html).toHaveAttribute('data-skin', 'escenario');
  await page.reload();
  await expect(html).toHaveAttribute('data-skin', 'escenario');
});
