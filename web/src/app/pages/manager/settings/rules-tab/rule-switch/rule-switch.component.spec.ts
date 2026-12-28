import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { provideTestApp, textOf } from '../../../../../../testing/providers';
import { RuleSwitchComponent } from './rule-switch.component';

@Component({
  imports: [RuleSwitchComponent],
  template: `<app-rule-switch inputId="st-x" text="settings.x" [field]="form.on" />`,
})
class HostComponent {
  readonly model = signal({ on: true });
  readonly form = form(this.model);
}

describe('RuleSwitchComponent', () => {
  it('turns the rule off and on, and says what it does', () => {
    TestBed.configureTestingModule({ imports: [HostComponent], providers: [provideTestApp()] });
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(textOf(el)).toContain('settings.x');
    expect(textOf(el)).toContain('settings.xHint');
    const box = el.querySelector<HTMLElement>('#st-x')!;
    expect(el.querySelector('label')!.getAttribute('for')).toBe('st-x');
    box.click();
    expect(fixture.componentInstance.model().on).toBe(false);
    box.click();
    expect(fixture.componentInstance.model().on).toBe(true);
  });
});
