import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form, minLength, required } from '@angular/forms/signals';
import { fill, mockDialogs, provideTestApp, settle, submit } from '../../../../testing/providers';
import { FORM } from '../../form.imports';
import { ChipsComponent } from '../chips/chips.component';
import { TimeZoneSelectComponent } from '../time-zone-select/time-zone-select.component';
import { UnsavedService } from '../../unsaved/unsaved.service';

@Component({
  imports: [FORM],
  template: `<form [formRoot]="form" [askToLeave]="ask()" [alsoChanged]="picture()">
    <input id="one" [formField]="form.one" />
    <input id="two" [formField]="form.two" />
  </form>`,
})
class Host {
  readonly ask = signal(true);
  readonly picture = signal(false);
  readonly saved = vi.fn();
  readonly model = signal({ one: 'Hall', two: '' });
  readonly form = form(this.model, (p) => required(p.two), {
    submission: { action: async () => this.saved() },
  });
}

@Component({
  imports: [FORM, ChipsComponent, TimeZoneSelectComponent],
  template: `<form [formRoot]="form">
    <app-select id="room" [formField]="form.room" [options]="[]" />
    <app-chips id="days" [formField]="form.days" [options]="[{ value: 1, label: 'Monday' }]" />
    <app-time-zone-select id="zone" [formField]="form.zone" />
  </form>`,
})
class OwnControls {
  readonly model = signal({ room: null as number | null, days: [] as number[], zone: '' });
  readonly missing = signal<'room' | 'days' | 'zone'>('room');
  readonly form = form(this.model, (p) => {
    required(p.room, { when: () => this.missing() === 'room' });
    minLength(p.days, () => (this.missing() === 'days' ? 1 : 0));
    required(p.zone, { when: () => this.missing() === 'zone' });
  });
}

describe('FormCareDirective', () => {
  async function render() {
    const dialogs = mockDialogs();
    TestBed.configureTestingModule({ providers: [provideTestApp(), dialogs.provider] });
    const fixture = TestBed.createComponent(Host);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    document.body.append(el);
    const asks = async () => !(await TestBed.inject(UnsavedService).mayLeave());
    return { fixture, el, host: fixture.componentInstance, asks };
  }

  it('goes to the first field to fill in when sent without it', async () => {
    const { fixture, el, host } = await render();
    submit(el);
    await vi.waitFor(() => expect(document.activeElement?.id).toBe('two'));
    expect(host.saved).not.toHaveBeenCalled();
    fill(el, '#two', 'x');
    el.querySelector<HTMLElement>('#one')!.focus();
    submit(el);
    await settle(fixture);
    await new Promise((done) => setTimeout(done));
    expect(host.saved).toHaveBeenCalledOnce();
    expect(document.activeElement?.id).toBe('one');
  });

  it('asks before what was typed is lost, not once it is as it was or saved', async () => {
    const { fixture, el, host, asks } = await render();
    expect(await asks()).toBe(false);
    fill(el, '#one', 'Room');
    await settle(fixture);
    expect(await asks()).toBe(true);
    fill(el, '#one', 'Hall');
    await settle(fixture);
    expect(await asks()).toBe(false);
    fill(el, '#one', 'Room');
    host.form().reset({ one: 'Room', two: '' });
    await settle(fixture);
    expect(await asks()).toBe(false);
  });

  it('counts what is not a field, and asks nothing where told not to', async () => {
    const { host, asks } = await render();
    host.picture.set(true);
    TestBed.tick();
    expect(await asks()).toBe(true);
    host.ask.set(false);
    TestBed.tick();
    expect(await asks()).toBe(false);
  });

  it('finds the box or button inside the controls of ours', async () => {
    TestBed.configureTestingModule({ providers: [provideTestApp()] });
    const fixture = TestBed.createComponent(OwnControls);
    const el = fixture.nativeElement as HTMLElement;
    document.body.append(el);
    for (const [missing, box] of [
      ['room', '#room'],
      ['days', 'app-chips button'],
      ['zone', '#zone'],
    ] as const) {
      fixture.componentInstance.missing.set(missing);
      await settle(fixture);
      submit(el);
      await vi.waitFor(() => expect(document.activeElement).toBe(el.querySelector(box)));
    }
  });
});
