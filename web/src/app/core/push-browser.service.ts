import { Injectable } from '@angular/core';
import { isAppleTouch, isOnHomeScreen } from './device.utils';
import { PushAddress, PushSupport } from './models/push.model';

/**
 * What the browser itself does for notifications: whether it can, the
 * question "Allow notifications?", and its address (its "subscription").
 * public/sw.js, which it starts, is what shows them.
 */
@Injectable({ providedIn: 'root' })
export class PushBrowserService {
  support(): PushSupport {
    if ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)
      return 'ready';
    return isAppleTouch() && !isOnHomeScreen() ? 'install' : 'none';
  }

  permission(): NotificationPermission {
    return this.support() === 'ready' ? Notification.permission : 'default';
  }

  /** Browsers only ask right after a tap, so nothing may come before this. */
  ask(): Promise<NotificationPermission> {
    return Notification.requestPermission();
  }

  /** The address it has now, if any. */
  async current(): Promise<{ address: PushAddress; key: string } | null> {
    const subscription = await (await this.worker())?.pushManager.getSubscription();
    return subscription ? { address: addressOf(subscription), key: keyOf(subscription) } : null;
  }

  /** A new address, which only takes what is signed with this key. */
  async subscribe(key: string): Promise<PushAddress> {
    // From the page's own folder, so a school at /classes has its own.
    await navigator.serviceWorker.register(new URL('sw.js', document.baseURI));
    const { pushManager } = await navigator.serviceWorker.ready;
    // One made with another key would be refused.
    await (await pushManager.getSubscription())?.unsubscribe();
    return addressOf(
      await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }),
    );
  }

  async unsubscribe(): Promise<void> {
    await (await (await this.worker())?.pushManager.getSubscription())?.unsubscribe();
  }

  /**
   * The worker of this install. Before it has one, the browser answers with
   * that of a school at the root of the same website, which is not ours.
   */
  private async worker(): Promise<ServiceWorkerRegistration | undefined> {
    const worker = await navigator.serviceWorker.getRegistration(document.baseURI);
    return worker?.scope === new URL('.', document.baseURI).href ? worker : undefined;
  }

  /** While the app is open: a notification arrived, or was tapped (with the page it is about). */
  listen({ open, told }: { open: (page: string) => void; told: () => void }): void {
    if (this.support() !== 'ready') return;
    navigator.serviceWorker.addEventListener('message', ({ data }: MessageEvent) => {
      if (typeof data?.open === 'string') open(data.open);
      if (data?.told) told();
    });
  }
}

function addressOf(subscription: PushSubscription): PushAddress {
  const { endpoint, keys } = subscription.toJSON();
  return {
    endpoint: endpoint ?? '',
    public_key: keys?.['p256dh'] ?? '',
    auth_token: keys?.['auth'] ?? '',
  };
}

/** The key it was made with, written as the API writes it. */
function keyOf(subscription: PushSubscription): string {
  const bytes = new Uint8Array(subscription.options.applicationServerKey ?? new ArrayBuffer(0));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
}
