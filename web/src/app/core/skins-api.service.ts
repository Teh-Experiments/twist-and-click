import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Skin, SkinList } from './models/skin.model';

const URL = 'api/manager/skins';

/** Manager endpoints for the installed skins (Settings > Appearance). */
@Injectable({ providedIn: 'root' })
export class SkinsApiService {
  private readonly http = inject(HttpClient);

  list(): Promise<SkinList> {
    return firstValueFrom(this.http.get<SkinList>(URL));
  }

  /** Adds the skin in a ZIP, or replaces the one with the same id. */
  async import(zip: File): Promise<Skin> {
    const form = new FormData();
    form.append('file', zip);
    return (await firstValueFrom(this.http.post<{ data: Skin }>(URL, form))).data;
  }

  remove(id: string): Promise<unknown> {
    return firstValueFrom(this.http.delete(`${URL}/${id}`));
  }
}
