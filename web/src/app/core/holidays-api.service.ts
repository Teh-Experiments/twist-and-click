import { Injectable, inject } from '@angular/core';
import { ApiHttpService } from './api-http.service';
import { Holiday, HolidayPreview } from './models/school-setup.model';

/** A holiday to save; with `notify`, the people whose classes it cancels or puts back on get an email. */
export type HolidayInput = Partial<Holiday> & { notify?: boolean };

/** A saved holiday, with the emails on their way (null when none were asked for). */
export type SavedHoliday = Holiday & { emails: number | null };

/** The days without classes, for managers. */
@Injectable({ providedIn: 'root' })
export class HolidaysApiService {
  private readonly http = inject(ApiHttpService);

  list = () => this.http.get<Holiday[]>('manager/holidays');
  create = (h: HolidayInput) => this.http.post<SavedHoliday>('manager/holidays', h);
  update = (id: number, h: HolidayInput) =>
    this.http.put<SavedHoliday>(`manager/holidays/${id}`, h);
  /** Deletes it, so its classes take place again; with `notify`, their people get an email. */
  remove = (id: number, notify = false) =>
    this.http.delete<{ emails: number | null }>(`manager/holidays/${id}`, { notify });
  /**
   * The class dates that closing these days would cancel, and how many people
   * they touch. For a saved holiday, also the dates that would take place again.
   */
  preview = (starts_on: string, ends_on: string, holiday_id?: number) =>
    this.http.get<HolidayPreview>('manager/holidays/preview', { starts_on, ends_on, holiday_id });
  /** The class dates that take place again when this holiday is deleted. */
  removal = (holiday_id: number) =>
    this.http.get<HolidayPreview>('manager/holidays/preview', { holiday_id });
}
