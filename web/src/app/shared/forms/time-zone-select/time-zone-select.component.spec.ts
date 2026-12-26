import { Component, signal } from '@angular/core';
import { form, FormField, required } from '@angular/forms/signals';
import { renderHost, settle } from '../../../../testing/providers';
import { TimeZoneSelectComponent } from './time-zone-select.component';

@Component({
  imports: [TimeZoneSelectComponent, FormField],
  template: `<app-time-zone-select id="tz" [formField]="form.timezone" />`,
})
class Host {
  readonly model = signal({ timezone: 'Europe/Madrid' });
  readonly form = form(this.model, (p) => required(p.timezone));
}

describe('TimeZoneSelectComponent', () => {
  async function render() {
    const { fixture, el, host } = renderHost(Host);
    await settle(fixture);
    const box = el.querySelector<HTMLInputElement>('input#tz')!;
    const type = async (text: string) => {
      box.click();
      box.value = text;
      box.dispatchEvent(new Event('input'));
      await settle(fixture);
    };
    const press = async (key: string) => {
      box.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      await settle(fixture);
    };
    const options = () =>
      [...document.querySelectorAll<HTMLElement>('[role="option"]')].map((o) =>
        o.textContent!.trim(),
      );
    return { fixture, el, host, box, type, press, options };
  }

  it('shows the zone, and the whole list until something is typed', async () => {
    const { fixture, box, options } = await render();
    expect(box.value).toBe('Europe/Madrid');
    box.click();
    await settle(fixture);
    expect(options().length).toBeGreaterThan(300);
    expect(options()).toContain('America/New York');
  });

  it('finds a zone by part of its name, and picks it', async () => {
    const { fixture, host, box, type, options } = await render();
    await type('new y');
    expect(options()).toEqual(['America/New York']);
    document.querySelector<HTMLElement>('[role="option"]')!.click();
    await settle(fixture);
    expect(host.model().timezone).toBe('America/New_York');
    expect(box.value).toBe('America/New York');
  });

  it('picks the only match when left, and the first one with Enter', async () => {
    const { host, box, type, press } = await render();
    await type('tokyo');
    await press('Tab');
    expect(host.model().timezone).toBe('Asia/Tokyo');
    expect(box.value).toBe('Asia/Tokyo');
    await type('europe/l');
    await press('Enter');
    expect(host.model().timezone).toBe('Europe/Lisbon');
    // Opened and nothing typed: Enter leaves the zone it has.
    box.click();
    await press('Enter');
    expect(host.model().timezone).toBe('Europe/Lisbon');
  });

  it('keeps the zone when the box is emptied or nothing is called that', async () => {
    const { host, box, type, press } = await render();
    await type('nowhere');
    expect(document.body.textContent).toContain('common.timezoneNone');
    await press('Tab');
    expect(box.value).toBe('Europe/Madrid');
    await type('');
    await press('Tab');
    expect(box.value).toBe('Europe/Madrid');
    await press('Escape');
    expect(box.value).toBe('Europe/Madrid');
    expect(host.model().timezone).toBe('Europe/Madrid');
  });
});
