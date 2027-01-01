import { expect, test } from '@playwright/test';
import { login } from './helpers';

test('@phone the calendar link has a button on an iPhone and steps on Android', async ({
  page,
  browserName,
}) => {
  await login(page, 'student');
  await page.goto('/profile');
  await expect(page.getByTestId('calendar-url')).toContainText('/api/calendar/');
  const open = page.getByRole('link', { name: 'Añadir al calendario' });
  const steps = page.getByTestId('calendar-android').getByRole('listitem');
  if (browserName === 'webkit') {
    await expect(open).toHaveAttribute('href', /^webcal:/);
    await expect(steps).toHaveCount(0);
  } else {
    await expect(steps).toHaveCount(4);
    await expect(open).toBeHidden();
  }
});

test('@phone an event is downloaded for the calendar', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'An iPhone shows the file instead.');
  await login(page, 'student');
  await page.goto('/student/events');
  await page.locator('a[href*="/student/events/"]').first().click();
  const download = page.waitForEvent('download');
  await page.getByTestId('add-to-calendar').click();
  expect((await download).suggestedFilename()).toMatch(/\.ics$/);
  expect(await (await download).failure()).toBeNull();
});
