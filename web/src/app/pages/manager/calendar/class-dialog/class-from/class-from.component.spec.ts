import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { ClassesApiService, ClassReach } from '../../../../../core/classes-api.service';
import { DanceClass } from '../../../../../core/school.model';
import { danceClass } from '../../../../../../testing/fixtures';
import {
  clickButton,
  mockService,
  provideTestApp,
  settle,
  textOf,
} from '../../../../../../testing/providers';
import { ClassFromComponent } from './class-from.component';

@Component({
  imports: [ClassFromComponent],
  template: `<app-class-from
    [field]="form.from"
    [danceClass]="danceClass()"
    [changed]="changed()"
    [(notify)]="notify"
    (cancelChange)="cancelled.set(true)"
  />`,
})
class HostComponent {
  readonly model = signal({ from: '2027-01-11' });
  readonly form = form(this.model);
  readonly danceClass = signal<DanceClass | undefined>(danceClass());
  readonly changed = signal(false);
  readonly notify = signal(true);
  readonly cancelled = signal(false);
}

describe('ClassFromComponent', () => {
  async function render(reach: ClassReach | Error = { students: 12, mail_configured: true }) {
    const api = mockService(ClassesApiService, {
      reach: reach instanceof Error ? vi.fn().mockRejectedValue(reach) : reach,
    });
    TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [provideTestApp(), api.provider],
    });
    const fixture = TestBed.createComponent(HostComponent);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, host: fixture.componentInstance, api: api.mock };
  }
  const reachText = (el: HTMLElement) => {
    const box = el.querySelector<HTMLElement>('[data-testid="reach"]');
    return box && textOf(box);
  };

  it('counts the students once the times change, for the date chosen', async () => {
    const { fixture, el, host, api } = await render();
    expect(textOf(el)).toContain('timetable.fromHint');
    expect(reachText(el)).toBeNull();
    host.changed.set(true);
    await settle(fixture);
    expect(api.reach).toHaveBeenCalledWith(10, '2027-01-11');
    expect(reachText(el)).toContain('timetable.reach.other');

    api.reach.mockResolvedValue({ students: 0, mail_configured: false });
    host.model.set({ from: '2027-02-01' });
    await settle(fixture);
    expect(api.reach).toHaveBeenLastCalledWith(10, '2027-02-01');
    expect(reachText(el)).toContain('timetable.reach.zero');
    expect(reachText(el)).toContain('timetable.notifyOff');
    expect(host.notify()).toBe(false);
    host.changed.set(false);
    await settle(fixture);
    expect(reachText(el)).toBeNull();
  });

  it('can leave the emails out', async () => {
    const { fixture, el, host } = await render();
    host.changed.set(true);
    await settle(fixture);
    el.querySelector<HTMLButtonElement>('[data-testid="reach"] button')!.click();
    await settle(fixture);
    expect(host.notify()).toBe(false);
  });

  it('drops an answer that comes after another date was chosen', async () => {
    const { fixture, el, host, api } = await render();
    let answer!: (r: unknown) => void;
    api.reach.mockReturnValueOnce(new Promise((r) => (answer = r)) as never);
    host.changed.set(true);
    fixture.detectChanges();
    api.reach.mockResolvedValueOnce({ students: 1, mail_configured: true });
    host.model.set({ from: '2027-02-01' });
    await settle(fixture);
    answer({ students: 50, mail_configured: true });
    await settle(fixture);
    expect(reachText(el)).toContain('timetable.reach.one');
  });

  it('says nothing when the students could not be counted', async () => {
    const { fixture, el, host } = await render(new Error('x'));
    host.changed.set(true);
    await settle(fixture);
    expect(reachText(el)).toBeNull();
  });

  it('shows the change waiting for its day, and asks to take it back', async () => {
    const { fixture, el, host } = await render();
    expect(el.querySelector('[data-testid="planned-change"]')).toBeNull();
    host.danceClass.set(
      danceClass({
        schedule_change: {
          from_date: '2027-02-04',
          weekday: 4,
          starts_at: '20:30',
          duration_minutes: 60,
          room: { id: 5, name: 'Small' },
        },
      }),
    );
    await settle(fixture);
    expect(textOf(el)).toContain('timetable.changePlanned');
    clickButton(el, 'timetable.changeRemove');
    expect(host.cancelled()).toBe(true);
  });

  it('is the first day of a new class', async () => {
    const { fixture, el, host } = await render();
    host.danceClass.set(undefined);
    host.changed.set(true);
    await settle(fixture);
    expect(textOf(el)).toContain('timetable.fromNewHint');
    expect(reachText(el)).toBeNull();
  });
});
