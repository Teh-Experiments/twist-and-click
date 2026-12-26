import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Holiday, HolidayPreview } from './models/school-setup.model';

/** A holiday to save; with `notify`, the people whose classes it cancels or puts back on get an email. */
export type HolidayInput = Partial<Holiday> & { notify?: boolean };

/** A saved holiday, with the emails on their way (null when none were asked for). */
export type SavedHoliday = Holiday & { emails: number | null };

/** The days without classes, for managers. */
@Injectable({ providedIn: 'root' })
export class HolidaysApiService {
  private readonly http = inject(HttpClient);

  list = () => firstValueFrom(this.http.get<Holiday[]>('api/manager/holidays'));
  create = (h: HolidayInput) =>
    firstValueFrom(this.http.post<SavedHoliday>('api/manager/holidays', h));
  update = (id: number, h: HolidayInput) =>
    firstValueFrom(this.http.put<SavedHoliday>(`api/manager/holidays/${id}`, h));
  /** Deletes it, so its classes take place again; with `notify`, their people get an email. */
  remove = (id: number, notify = false) =>
    firstValueFrom(
      this.http.delete<{ emails: number | null }>(`api/manager/holidays/${id}`, {
        params: { notify: notify ? 1 : 0 },
      }),
    );
  /**
   * The class dates that closing these days would cancel, and how many people
   * they touch. For a saved holiday, also the dates that would take place again.
   */
  preview = (starts_on: string, ends_on: string, holiday_id?: number) =>
    firstValueFrom(
      this.http.get<HolidayPreview>('api/manager/holidays/preview', {
        params: { starts_on, ends_on, ...(holiday_id ? { holiday_id } : {}) },
      }),
    );
  /** The class dates that take place again when this holiday is deleted. */
  removal = (holiday_id: number) =>
    firstValueFrom(
      this.http.get<HolidayPreview>('api/manager/holidays/preview', { params: { holiday_id } }),
    );
}
