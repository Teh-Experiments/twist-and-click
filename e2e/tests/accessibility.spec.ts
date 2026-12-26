import { expect, test } from '@playwright/test';
import { login } from './helpers';

/** For people who use the keyboard, a screen reader, paper or less movement. */

test('each page names the tab and takes the keyboard, going back too', async ({ page }) => {
  await login(page, 'manager');
  await expect(page).toHaveTitle(/^Hoy · ./);
  const menu = page.getByRole('navigation', { name: 'Menú' });
  await menu.getByRole('link', { name: 'Alumnos' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/manager\/students$/);
  await expect(page).toHaveTitle(/^Alumnos · ./);
  await expect(page.locator('#main')).toBeFocused();
  await page.goBack();
  await expect(page).toHaveTitle(/^Hoy · ./);
  await expect(page.locator('#main')).toBeFocused();
});

test('"skip to content" goes to the content of the page it is on', async ({ page }) => {
  await login(page, 'manager');
  await page.goto('/manager/students');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Saltar al contenido' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main')).toBeFocused();
  await expect(page).toHaveURL(/\/manager\/students$/);
});

test('a printed page has no menus and is light, in dark mode too', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('tc.theme', 'dark'));
  await login(page, 'manager');
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.emulateMedia({ media: 'print' });
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  await expect(page.locator('aside')).toBeHidden();
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await expect(page.locator('app-stage').first()).toHaveCSS(
    'background-color',
    'rgb(255, 255, 255)',
  );
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await expect(page.locator('html')).toHaveClass(/dark/);
});

test('the browser finds what it needs to keep the app on a home screen', async ({ page }) => {
  await page.goto('/login');
  const href = await page.locator('link[rel=manifest]').getAttribute('href');
  const address = new URL(href!, page.url());
  const manifest = await (await page.request.get(address.href)).json();
  expect(manifest.name).toBeTruthy();
  expect(new URL(manifest.start_url, address).pathname).toBe('/');
  for (const icon of manifest.icons) {
    const file = await page.request.get(new URL(icon.src, address).href);
    expect(file.headers()['content-type']).toBe(icon.type);
  }
});

for (const theme of ['light', 'dark']) {
  test(`the outline of what the keyboard is on stands out, in ${theme} mode`, async ({ page }) => {
    await page.addInitScript((mode) => localStorage.setItem('tc.theme', mode), theme);
    await page.goto('/login');
    await page.getByLabel('Contraseña', { exact: true }).focus();
    await expect(page.locator('html')).toHaveClass(theme === 'dark' ? /dark/ : /^(?!.*dark)/);
    const button = page.getByRole('button', { name: 'Entrar' });
    while (!(await button.evaluate((e) => e === document.activeElement)))
      await page.keyboard.press('Tab');
    // At least 3 to 1 against the card it is drawn on (WCAG 1.4.11), once it has faded in.
    await expect.poll(() => button.evaluate(ringContrast)).toBeGreaterThanOrEqual(3);
  });
}

/** How much the ring around a focused element (its box-shadow) stands out from the card behind it. */
function ringContrast(element: Element): number {
  const ctx = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext(
    '2d',
  )!;
  let behind = element.parentElement!;
  while (getComputedStyle(behind).backgroundColor === 'rgba(0, 0, 0, 0)')
    behind = behind.parentElement!;
  const card = getComputedStyle(behind).backgroundColor;
  const rings = getComputedStyle(element).boxShadow.split(/,(?![^(]*\))/);
  // The widest one, 5px with the gap; nothing until it has grown.
  const ring = rings.find((shadow) => / 0px 0px 0px 5px/.test(shadow))?.replace(/ 0px.*/, '');
  const light = (...colours: string[]) => {
    for (const colour of colours) {
      ctx.fillStyle = colour;
      ctx.fillRect(0, 0, 1, 1);
    }
    const [r, g, b] = [...ctx.getImageData(0, 0, 1, 1).data].map((v) =>
      v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4,
    );
    return 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05;
  };
  const [one, other] = [light(card), light(card, ring ?? card)];
  return Math.max(one, other) / Math.min(one, other);
}

test('dialogs open without moving for people who ask for less movement', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await login(page, 'manager');
  await page.goto('/manager/students');
  await page.getByRole('button', { name: 'Nuevo alumno' }).click();
  const dialog = page.locator('hlm-dialog-content');
  await expect(dialog).toBeVisible();
  // It is animated, but for no time at all.
  await expect(dialog).not.toHaveCSS('animation-name', 'none');
  const seconds = await dialog.evaluate((e) => parseFloat(getComputedStyle(e).animationDuration));
  expect(seconds).toBeLessThan(0.02);
});
