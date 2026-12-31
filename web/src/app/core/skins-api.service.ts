import { Injectable, inject } from '@angular/core';
import { ApiHttpService } from './api-http.service';
import { Skin, SkinList } from './models/skin.model';

/** Manager endpoints for the installed skins (Settings > Appearance). */
@Injectable({ providedIn: 'root' })
export class SkinsApiService {
  private readonly http = inject(ApiHttpService);

  list(): Promise<SkinList> {
    return this.http.get<SkinList>('manager/skins');
  }

  /** Adds the skin in a ZIP, or replaces the one with the same id. */
  async import(zip: File): Promise<Skin> {
    const form = new FormData();
    form.append('file', zip);
    return (await this.http.post<{ data: Skin }>('manager/skins', form)).data;
  }

  remove(id: string): Promise<unknown> {
    return this.http.delete(`manager/skins/${id}`);
  }
}
