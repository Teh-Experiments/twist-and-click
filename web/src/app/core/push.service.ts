import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { NoticeGroup, NoticeWays, PushDevice, PushHere, PushStatus } from './models/push.model';
import { storeFlag, storedFlag } from '../shared/stored-flag.utils';
import { BulletinBoardService } from './bulletin-board.service';
import { keepHere, readKept } from './device-storage.utils';
import { installKey } from './install-key.utils';
import { ownAnswers, ownSignal } from './own.utils';
import { NoticesService } from './notices.service';
import { PushApiService } from './push-api.service';
import { PushBrowserService } from './push-browser.service';
import { SchoolClockService } from './school-clock.service';
import { SessionService } from './session.service';

/** Where this browser remembers whose notifications it shows, at this school. */
const keptKey = () => installKey('push-device');

interface Kept {
  user: number;
  device: number;
  endpoint: string;
}

/**
 * Notifications for whoever is logged in: whether this browser shows them,
 * their other devices, and what they are told that way. The browser and the
 * school can each forget the other (a new password forgets every device, a
 * browser can change its address), so each visit puts the two in step.
 */
@Injectable({ providedIn: 'root' })
export class PushService {
  private readonly api = inject(PushApiService);
  private readonly browser = inject(PushBrowserService);
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly notices = inject(NoticesService);
  private readonly board = inject(BulletinBoardService);
  private readonly clock = inject(SchoolClockService);
  private readonly asking = ownAnswers();
  private going?: { user: number | undefined; done: Promise<void> };

  readonly status = ownSignal<PushStatus | null>(null);
  private readonly permission = signal(this.browser.permission());
  /** This browser, among their devices. */
  readonly device = ownSignal<number | null>(null);

  readonly here = computed<PushHere>(() => {
    const support = this.browser.support();
    if (support !== 'ready') return support;
    if (this.permission() === 'denied') return 'blocked';
    return this.device() === null ? 'off' : 'on';
  });

  /** Whether this visit has already looked at both, browser and school: until then "off" is only a guess. */
  readonly known = ownSignal(false);
  /** They had them on in this browser and did not turn them off here: logging out did, or a new password. */
  private readonly had = ownSignal(false);
  readonly lapsed = computed(
    () => this.known() && this.had() && !!this.status()?.enabled && this.here() === 'off',
  );

  /** Called once, when the app starts. Whoever never turned them on asks for nothing. */
  start(): void {
    this.browser.listen({
      open: (page) => {
        void this.router.navigateByUrl(page);
        // It may be the page already open, which then only has to load again.
        this.clock.cameBack();
      },
      told: () => {
        void this.notices.refreshQuietly();
        void this.board.refreshQuietly();
      },
    });
    effect(() => {
      const user = this.session.user();
      if (user && this.browser.permission() === 'granted')
        untracked(() => void this.refresh().catch(() => undefined));
    });
  }

  /** Pages and the start of the app can ask at once: it is done once. */
  refresh(): Promise<void> {
    const user = this.session.user()?.id;
    if (!this.going || this.going.user !== user) {
      const done = this.load().finally(() => {
        if (this.going?.done === done) this.going = undefined;
      });
      this.going = { user, done };
    }
    return this.going.done;
  }

  private async load(): Promise<void> {
    const mine = this.asking();
    const status = await this.api.status();
    if (!mine()) return;
    this.permission.set(this.browser.permission());
    this.status.set(status);
    if (this.browser.support() === 'ready') await this.putInStep(status, mine);
    if (!mine()) return;
    this.had.set(storedFlag(this.hadKey()));
    this.known.set(true);
  }

  private async putInStep(status: PushStatus, mine: () => boolean): Promise<void> {
    const kept = this.kept();
    const now = await this.browser.current();
    if (!mine()) return;
    // The browser changed its address while the app was closed, and the old one is of no use.
    const gone = !!kept && status.gone.includes(kept.device);
    if (!kept || (!gone && !status.devices.some((d) => d.id === kept.device))) {
      // Of someone else who used this browser, or turned off from another device.
      if (now) await this.browser.unsubscribe();
      return this.forget();
    }
    if (!status.enabled || !status.key) return;
    if (this.permission() !== 'granted') {
      // Taken away in the browser's settings: the news goes by email again.
      this.forget();
      return this.drop(kept.device);
    }
    if (!gone && now?.key === status.key && now.address.endpoint === kept.endpoint) {
      this.setHad(true);
      return this.device.set(kept.device);
    }
    await this.register(status.key);
    if (this.device() !== kept.device) await this.drop(kept.device);
  }

  /** After a tap on the button. Resolves with what the person answered to the browser. */
  async turnOn(): Promise<NotificationPermission> {
    const answer = await this.browser.ask();
    this.permission.set(answer);
    const key = this.status()?.key;
    if (answer === 'granted' && key) await this.register(key);
    return answer;
  }

  async turnOff(): Promise<void> {
    const id = this.device();
    if (id !== null) await this.remove(id);
  }

  /** Takes one of their devices off, this one or another. */
  async remove(id: number): Promise<void> {
    await this.drop(id);
    if (this.device() !== id) return;
    this.setHad(false);
    this.forget();
    await this.browser.unsubscribe();
  }

  /** They saw that they are off here and want it so: nothing reminds them again. */
  leaveOff(): void {
    this.setHad(false);
  }

  async choose(group: NoticeGroup, ways: NoticeWays): Promise<void> {
    const mine = this.asking();
    const { choices } = await this.api.choose(group, ways);
    if (mine()) this.status.update((s) => s && { ...s, choices });
  }

  /** Sends one to each of their devices. Resolves with how many took it; those that are gone go from the list. */
  async test(): Promise<number> {
    const { sent } = await this.api.test();
    await this.refresh();
    return sent;
  }

  /** After a new password, which turned them off everywhere: this browser is still theirs. */
  async renew(): Promise<void> {
    const key = this.status()?.key;
    if (this.here() !== 'on' || !key) return;
    this.setDevices(() => []);
    await this.register(key);
  }

  /** What logging out takes off, also before this visit has looked at the school's list. */
  leaving(): number | null {
    return this.device() ?? this.kept()?.device ?? null;
  }

  /** They logged out: the next person here must not see their news. */
  async leave(): Promise<void> {
    this.forget();
    if (this.browser.support() === 'ready') await this.browser.unsubscribe();
  }

  private async register(key: string): Promise<void> {
    const mine = this.asking();
    const user = this.session.user()?.id;
    const address = await this.browser.subscribe(key);
    try {
      const { data } = await this.api.addDevice(address);
      if (!mine() || !user) return;
      this.keep({ user, device: data.id, endpoint: address.endpoint });
      this.setHad(true);
      this.device.set(data.id);
      this.setDevices((all) => [...all.filter((d) => d.id !== data.id), data]);
    } catch (err) {
      // The school doesn't know this address, so nothing would ever come.
      await this.browser.unsubscribe();
      this.forget();
      throw err;
    }
  }

  private async drop(id: number): Promise<void> {
    await this.api.removeDevice(id);
    this.setDevices((all) => all.filter((d) => d.id !== id));
  }

  private setDevices(change: (all: PushDevice[]) => PushDevice[]): void {
    this.status.update((s) => s && { ...s, devices: change(s.devices) });
  }

  private hadKey(): string {
    return `push-had.${this.session.user()?.id}`;
  }

  private setHad(on: boolean): void {
    this.had.set(on);
    storeFlag(this.hadKey(), on);
  }

  /** What this browser remembers, when it is about whoever is logged in. */
  private kept(): Kept | null {
    try {
      const kept = JSON.parse(readKept(keptKey()) ?? 'null') as Kept | null;
      return kept?.user === this.session.user()?.id ? kept : null;
    } catch {
      return null;
    }
  }

  private keep(kept: Kept): void {
    // Without storage the next visit turns them off here.
    keepHere(keptKey(), JSON.stringify(kept));
  }

  private forget(): void {
    this.device.set(null);
    keepHere(keptKey(), null);
  }
}
