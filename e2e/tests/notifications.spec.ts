import { BrowserContext, expect, Page, test } from '@playwright/test';
import { choose, day, login, logout } from './helpers';

/**
 * Notifications in a real browser. The tests write to no outside service, so
 * the browser's address is made up here, and the message is handed to the
 * browser as its own service would: what shows it is the app's own sw.js.
 * Like a real one, the address stays from one page to the next: a new one on
 * each would be added to the school's list again, and one whose answer comes
 * after logging out stays there.
 */
async function withAddress(context: BrowserContext): Promise<void> {
  await context.grantPermissions(['notifications']);
  await context.addInitScript(() => {
    const url = (bytes: ArrayBuffer) =>
      btoa(String.fromCharCode(...new Uint8Array(bytes)))
        .replaceAll('+', '-')
        .replaceAll('/', '_')
        .replaceAll('=', '');
    const kept = 'e2e-push-address';
    const current = () => {
      const { endpoint, keys, key } = JSON.parse(localStorage.getItem(kept) ?? '{}');
      if (!endpoint) return null;
      const bytes = atob(key.replaceAll('-', '+').replaceAll('_', '/'));
      return {
        toJSON: () => ({ endpoint, keys }),
        options: { applicationServerKey: Uint8Array.from(bytes, (c) => c.charCodeAt(0)).buffer },
        unsubscribe: async () => {
          localStorage.removeItem(kept);
          return true;
        },
      } as unknown as PushSubscription;
    };
    PushManager.prototype.getSubscription = async () => current();
    PushManager.prototype.subscribe = async (options) => {
      const pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, [
        'deriveBits',
      ]);
      const keys = {
        p256dh: url(await crypto.subtle.exportKey('raw', pair.publicKey)),
        auth: url(crypto.getRandomValues(new Uint8Array(16)).buffer),
      };
      const endpoint = `https://fcm.googleapis.com/fcm/send/e2e-${crypto.randomUUID()}`;
      const key = String(options?.applicationServerKey);
      localStorage.setItem(kept, JSON.stringify({ endpoint, keys, key }));
      return current()!;
    };
  });
}

/**
 * What the browser does when its push service brings a message. Ends once the
 * notification is on the screen: Chromium forgets one that a page asks about
 * between saving it and showing it.
 */
async function deliver(page: Page, message: object): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  const registered = new Promise<string>((resolve) =>
    cdp.on('ServiceWorker.workerRegistrationUpdated', ({ registrations }) => {
      if (registrations[0]) resolve(registrations[0].registrationId);
    }),
  );
  await cdp.send('ServiceWorker.enable');
  const [worker] = page.context().serviceWorkers();
  await worker.evaluate(() => {
    const scope = self as unknown as {
      registration: ServiceWorkerRegistration;
      onScreen: Promise<void>;
    };
    const show = scope.registration.showNotification.bind(scope.registration);
    scope.onScreen = new Promise((resolve, reject) => {
      scope.registration.showNotification = (...args) => {
        const done = show(...args);
        done.then(resolve, reject);
        return done;
      };
    });
  });
  await cdp.send('ServiceWorker.deliverPushMessage', {
    origin: new URL(page.url()).origin,
    registrationId: await registered,
    data: JSON.stringify(message),
  });
  await worker.evaluate(() => (self as unknown as { onScreen: Promise<void> }).onScreen);
}

const shown = (page: Page) =>
  page.evaluate(async () => {
    const all = await (await navigator.serviceWorker.ready).getNotifications();
    return all.map((n) => ({ title: n.title, body: n.body, page: n.data.page }));
  });

test('a student turns on notifications, gets one with the app open, and logs out', async ({
  page,
  context,
}) => {
  await withAddress(context);
  await login(page, 'student');
  // Turned off everywhere, also when a try before this one left them on.
  await page.evaluate(async () => {
    const { devices } = await (await fetch('/api/push')).json();
    for (const { id } of devices) await fetch(`/api/push/devices/${id}`, { method: 'DELETE' });
  });
  await page.reload();
  // Home offers them once the first explanation is read.
  const offer = page.getByTestId('push-offer');
  await page.getByTestId('welcome').getByRole('button', { name: 'Entendido' }).click();
  await expect(offer.getByRole('button', { name: 'Activar notificaciones' })).toBeVisible();
  await page.goto('/profile');
  const card = page.getByTestId('notifications');
  await expect(card.getByText('te llegará un correo')).toBeVisible();
  await card.getByRole('button', { name: 'Activar notificaciones' }).click();
  await expect(page.getByText('Notificaciones activadas', { exact: true })).toBeVisible();
  await expect(card.getByRole('listitem')).toHaveCount(1);
  await expect(card.getByRole('listitem')).toContainText('Chrome');
  await expect(card.getByText('te llegará un correo')).toBeHidden();

  const title = 'Se ha abierto una plaza';
  await deliver(page, {
    web_push: 8030,
    notification: {
      title,
      body: 'Falta un leader',
      navigate: `${new URL(page.url()).origin}/student/spots?session=0`,
    },
  });
  await expect
    .poll(() => shown(page))
    .toEqual([{ title, body: 'Falta un leader', page: 'student/spots?session=0' }]);

  // Tapping it takes the window that is open to its page.
  const worker = context.serviceWorkers()[0];
  await worker.evaluate(async () => {
    const scope = self as unknown as { registration: ServiceWorkerRegistration };
    const [notification] = await scope.registration.getNotifications();
    const Tap = (self as unknown as { NotificationEvent: typeof Event }).NotificationEvent;
    self.dispatchEvent(new Tap('notificationclick', { notification } as unknown as EventInit));
  });
  await expect(page).toHaveURL(/\/student\/spots/);
  await expect.poll(() => shown(page)).toEqual([]);

  await page.goto('/student');
  await expect(page.getByTestId('agenda')).toBeVisible();
  await expect(offer).toBeHidden();

  // The next person to use this browser sees none of it.
  await page.goto('/profile');
  await page.getByTestId('identity').getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page).toHaveURL(/\/login/);
  await login(page, 'student');
  await page.goto('/profile');
  await expect(card.getByRole('button', { name: 'Activar notificaciones' })).toBeVisible();
  await expect(card.getByRole('listitem')).toHaveCount(0);

  // The same person finds the bell crossed out, and turns them on where it leads.
  await page.goto('/student');
  await page.getByRole('link', { name: 'Notificaciones desactivadas en este dispositivo' }).click();
  await expect(page).toHaveURL(/\/notices$/);
  const lapsed = page.getByTestId('push-lapsed');
  await lapsed.getByRole('button', { name: 'Activar notificaciones' }).click();
  await expect(lapsed).toBeHidden();
  await expect(page.getByTestId('bell-off')).toHaveCount(0);
  await page.goto('/student');
  await expect(page.getByTestId('agenda')).toBeVisible();
  await expect(page.getByTestId('bell-off')).toHaveCount(0);
});

test('the students of a cancelled class find it in Avisos, with what the school wrote', async ({
  page,
}) => {
  await login(page, 'student');
  const { data } = await (
    await page.request.get(`/api/student/sessions?from=${day(2)}&to=${day(16)}`)
  ).json();
  const soon = data.find((s: { status: string }) => s.status === 'scheduled');
  await logout(page);

  await login(page, 'manager');
  await page.goto(`/manager/sessions/${soon.id}`);
  await page.getByRole('button', { name: 'Más', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Cancelar esta clase' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel('Avisar a los alumnos y profesores de esta clase')).toBeChecked();
  await dialog
    .getByLabel('Nota para los alumnos y profesores (opcional)')
    .fill('Se ha roto la caldera.');
  await dialog.getByRole('button', { name: 'Sí, cancelar la clase' }).click();
  await expect(page.getByText(/Cancelada\. Avis/)).toBeVisible();
  await logout(page);

  await login(page, 'student');
  const bell = page.getByTestId('notices-bell').filter({ visible: true });
  await expect(bell.getByTestId('notices-dot')).toBeVisible();
  await bell.click();
  const notice = page.getByTestId('notice').first();
  await expect(notice).toContainText('Nuevo');
  await expect(notice.getByTestId('note')).toHaveText('Se ha roto la caldera.');
  await expect(bell.getByTestId('notices-dot')).toBeHidden();
  await notice.getByRole('link', { name: 'Ver' }).click();
  await expect(page).not.toHaveURL(/notices/);

  // They can do without some news, never without those of their classes.
  await page.goto('/profile');
  const choices = page.getByTestId('choices');
  const list = page.getByRole('listbox');
  await choices.getByLabel('Cambios en tus clases').click();
  await expect(list.getByRole('option', { name: 'Nada' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await choose(page, choices.getByLabel('Novedades de eventos'), 'Nada');
  await page.reload();
  await expect(choices.getByLabel('Novedades de eventos')).toHaveText('Nada');

  // The class goes back on, so the tests after this one find the week as it was.
  await logout(page);
  await login(page, 'manager');
  await page.goto(`/manager/sessions/${soon.id}`);
  await page.getByRole('button', { name: 'Más', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Deshacer la cancelación' }).click();
  await dialog.getByRole('button', { name: 'Sí, recuperar la clase' }).click();
  await expect(dialog).toBeHidden();
});

test('an iPhone is shown how to put the app on the home screen @phone', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'webkit', 'Only an iPhone needs it.');
  await login(page, 'student');
  await page.goto('/student/spots');
  await page.getByRole('button', { name: 'Ver cómo' }).click();
  const guide = page.getByRole('dialog');
  await expect(guide.getByRole('listitem')).toHaveCount(4);
  await guide.getByRole('button', { name: 'Entendido' }).click();
  await expect(guide).toBeHidden();
});
