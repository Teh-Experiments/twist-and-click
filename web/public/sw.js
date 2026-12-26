// Shows the school's notifications when the app is closed, and opens the app
// when one is tapped. It does nothing else: it keeps no copy of the app.
// Registered by src/app/core/push-browser.service.ts; what it reads is written
// by api/app/Support/Push/PushText.php.

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  const { title, body, lang, navigate } = read(event.data);
  event.waitUntil(tellPages());
  event.waitUntil(
    // Browsers take the permission away from pages that receive one and show nothing.
    self.registration.showNotification(title ?? self.location.hostname, {
      body,
      lang,
      icon: 'icon-192.png',
      // Android draws this one, in one colour, at the top of the screen.
      badge: 'badge-96.png',
      data: { page: pageOf(navigate) },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(open(event.notification.data?.page ?? ''));
});

/** The app, where it is open, puts a dot on its bell. */
async function tellPages() {
  for (const page of await self.clients.matchAll({ type: 'window' }))
    page.postMessage({ told: true });
}

function read(data) {
  try {
    return data.json().notification ?? {};
  } catch {
    return {};
  }
}

/** The page of the app an address is about, without this school's own part ("student/spots"). */
function pageOf(address) {
  try {
    const { pathname, search } = new URL(address);
    const folder = new URL(self.registration.scope).pathname;
    return pathname.startsWith(folder) ? pathname.slice(folder.length) + search : '';
  } catch {
    return '';
  }
}

/** In the window that is open already, if there is one. Always in this school's own app. */
async function open(page) {
  const windows = await self.clients.matchAll({ type: 'window' });
  const here = windows.find((w) => w.focused) ?? windows[0];
  if (!here) return self.clients.openWindow(new URL(`./${page}`, self.registration.scope));
  here.postMessage({ open: `/${page}` });
  return here.focus();
}
