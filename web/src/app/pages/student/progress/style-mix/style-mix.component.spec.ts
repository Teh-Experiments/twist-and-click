import { TestBed } from '@angular/core/testing';
import { progress } from '../../../../../testing/progress.fixtures';
import { provideTestApp, textOf } from '../../../../../testing/providers';
import { StyleMixComponent } from './style-mix.component';

describe('StyleMixComponent', () => {
  function render(roles = progress().roles, onStage = false) {
    TestBed.configureTestingModule({ imports: [StyleMixComponent], providers: [provideTestApp()] });
    const fixture = TestBed.createComponent(StyleMixComponent);
    fixture.componentRef.setInput('styles', progress().disciplines);
    fixture.componentRef.setInput('roles', roles);
    fixture.componentRef.setInput('onStage', onStage);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('gives each dance style a bar against the most danced', () => {
    const el = render();
    const rows = [...el.querySelectorAll<HTMLElement>('[data-testid=style-row]')];
    expect(rows.map((r) => textOf(r))).toEqual([
      expect.stringMatching(/Lindy hop progress.classes.other · 3 h/),
      expect.stringMatching(/Balboa progress.classes.one · 1 h/),
    ]);
    const widths = rows.map(
      (r) => r.querySelector<HTMLElement>('.rounded-full > div')!.style.width,
    );
    expect(widths[0]).toBe('100%');
    expect(parseFloat(widths[1])).toBeCloseTo(33.33, 1);
  });

  it('splits the classes by the roles danced', () => {
    const roles = textOf(render().querySelector<HTMLElement>('[data-testid=roles]')!);
    expect(roles).toContain('roles.leader 1');
    expect(roles).toContain('roles.follower 3');
    expect(roles).not.toContain('roles.both');
  });

  it('says nothing about roles where classes have none', () => {
    expect(render({ leader: 0, follower: 0, both: 0 }).querySelector('[data-testid=roles]')).toBe(
      null,
    );
  });

  it('draws lighter tracks and text on the dark panel of the period', () => {
    const light = render();
    expect(light.querySelector('.bg-muted')).not.toBe(null);
    expect(light.querySelector('.text-stage-muted')).toBe(null);
    TestBed.resetTestingModule();

    const dark = render(undefined, true);
    expect(dark.querySelector('.bg-muted')).toBe(null);
    expect(dark.querySelectorAll('.text-stage-muted').length).toBeGreaterThan(2);
  });
});
