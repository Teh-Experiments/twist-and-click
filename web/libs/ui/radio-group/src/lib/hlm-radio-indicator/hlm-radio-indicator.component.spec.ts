import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmRadioGroupImports } from '../../index';

@Component({
  imports: [HlmRadioGroupImports],
  template: `<hlm-radio-group
    class="test-extra"
    [value]="value()"
    (valueChange)="value.set($event)"
  >
    <label for="day"
      ><hlm-radio inputId="day" value="day" aria-label="Day" class="row"
        ><hlm-radio-indicator indicator />Day</hlm-radio
      ></label
    >
    <hlm-radio inputId="week" value="week" [disabled]="locked()"
      ><hlm-radio-indicator indicator />Week</hlm-radio
    >
    <label><hlm-radio value="month" disabled>Month</hlm-radio></label>
  </hlm-radio-group>`,
})
class Host {
  readonly value = signal<string | null>('day');
  readonly locked = signal(false);
}

function render() {
  const fixture = TestBed.createComponent(Host);
  fixture.detectChanges();
  const el: HTMLElement = fixture.nativeElement;
  const radio = (id: string) => el.querySelector<HTMLInputElement>(`input#${id}`)!;
  return { fixture, host: fixture.componentInstance, el, radio };
}

describe('HlmRadioIndicator', () => {
  it('draws the round mark with its inner dot', () => {
    const { el } = render();
    const [day, week] = el.querySelectorAll<HTMLElement>('[data-slot="radio-group-indicator"]');
    expect(day.classList).toContain('rounded-full');
    expect(day.querySelector('*')).not.toBeNull();
    expect(week.classList).toContain('rounded-full');
  });
});
