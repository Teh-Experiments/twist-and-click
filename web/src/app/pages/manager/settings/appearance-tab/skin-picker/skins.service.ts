import { Injectable, inject, signal } from '@angular/core';
import { Skin, SkinList } from '../../../../../core/school.model';
import { SkinsApiService } from '../../../../../core/skins-api.service';
import { DEFAULT_SKIN } from '../../../../../core/skins.config';
import { ThemeService } from '../../../../../core/theme.service';

/**
 * The skins of Settings > Appearance: the default look and those installed on
 * the server. The styles of each go on the page as it is listed, so its card
 * shows its own font and a tap tries it on at once.
 */
@Injectable()
export class SkinsService {
  private readonly api = inject(SkinsApiService);
  private readonly theme = inject(ThemeService);

  readonly skins = signal<Skin[]>([DEFAULT_SKIN]);
  readonly problems = signal<SkinList['problems']>([]);
  readonly canImport = signal(true);

  async load(): Promise<void> {
    const list = await this.api.list();
    for (const skin of list.data) this.theme.addSkin(skin.id, skin.css);
    this.skins.set([DEFAULT_SKIN, ...list.data]);
    this.problems.set(list.problems);
    this.canImport.set(list.can_import);
  }

  /** Adds the skin in a ZIP, or replaces the one with the same id. */
  async import(file: File): Promise<Skin> {
    const skin = await this.api.import(file);
    await this.load();
    return skin;
  }

  async remove(skin: Skin): Promise<void> {
    await this.api.remove(skin.id);
    await this.load();
  }

  find(id: string): Skin {
    return this.skins().find((s) => s.id === id) ?? DEFAULT_SKIN;
  }
}
