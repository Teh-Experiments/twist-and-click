import { Page, expect, test } from '@playwright/test';
import { login } from './helpers';

/**
 * What Android's browsers do once they see that the app can be installed. A
 * test can't make them: they wait until the person has used it for a while,
 * and their question is outside the page.
 */
async function browserOffers(page: Page, outcome: 'accepted' | 'dismissed'): Promise<void> {
  await page.evaluate((answer) => {
    const event = new Event('beforeinstallprompt', { cancelable: true });
    const asked = async () => void document.body.setAttribute('data-asked', answer);
    dispatchEvent(
      Object.assign(event, { prompt: asked, userChoice: Promise.resolve({ outcome: answer }) }),
    );
  }, outcome);
}

const account = (page: Page) => page.getByRole('button', { name: 'Tu cuenta' });
const item = (page: Page) => page.getByRole('menuitem', { name: 'Instalar la aplicación' });

test('@phone a phone installs the app from the menu', async ({ page, browserName }) => {
  const iphone = browserName === 'webkit';
  await login(page, 'student');
  await account(page).click();
  await item(page).click();
  const guide = page.getByRole('dialog');
  await expect(guide.getByRole('listitem')).toHaveCount(3);
  await expect(guide).toContainText(iphone ? 'Toca Compartir' : 'Abre el menú de tu navegador');
  await guide.getByRole('button', { name: 'Entendido' }).click();
  await expect(guide).toBeHidden();

  // From More too, where the keyboard goes back to on closing them.
  await page.getByTestId('more-tab').click();
  await page.getByRole('button', { name: 'Instalar la aplicación' }).click();
  await guide.getByRole('button', { name: 'Entendido' }).click();
  await expect(guide).toBeHidden();
  await expect(page.getByTestId('more-tab')).toBeFocused();
  if (iphone) return;

  // Once the browser can ask, there are no steps to follow.
  await browserOffers(page, 'accepted');
  await account(page).click();
  await item(page).click();
  await expect(page.locator('body')).toHaveAttribute('data-asked', 'accepted');
  await expect(guide).toBeHidden();
  await account(page).click();
  await expect(page.getByRole('menuitem', { name: 'Mi perfil' })).toBeVisible();
  await expect(item(page)).toBeHidden();
});

test('@phone Home suggests installing it, until a no', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'There it comes with the notifications.');
  await login(page, 'teacher');
  const push = page.getByTestId('push-offer');
  const install = page.getByTestId('install-offer');
  await browserOffers(page, 'dismissed');
  // One suggestion at a time.
  await expect(push).toBeVisible();
  await push.getByRole('button', { name: 'Ahora no' }).click();
  await expect(push).toBeHidden();
  await expect(install).toBeHidden();

  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await browserOffers(page, 'dismissed');
  await install.getByRole('button', { name: 'Instalar la aplicación' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-asked', 'dismissed');
  await expect(install).toBeHidden();

  // The menu still has it, and Home doesn't after a new visit.
  await page.reload();
  await account(page).click();
  await expect(item(page)).toBeVisible();
  await expect(install).toBeHidden();
});

test('a computer is not told to install it', async ({ page }) => {
  await login(page, 'student');
  await page.getByRole('button', { name: 'student@example.com' }).click();
  await expect(page.getByRole('menuitem', { name: 'Mi perfil' })).toBeVisible();
  await expect(item(page)).toBeHidden();
});
