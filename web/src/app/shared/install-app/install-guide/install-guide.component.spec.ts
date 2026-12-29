import { TestBed } from '@angular/core/testing';
import { clickButton, provideDialog, provideTestApp, textOf } from '../../../../testing/providers';
import { InstallGuideComponent, InstallGuideData } from './install-guide.component';

describe('InstallGuideComponent', () => {
  function render(data: InstallGuideData) {
    TestBed.resetTestingModule();
    const dialog = provideDialog(data);
    TestBed.configureTestingModule({
      imports: [InstallGuideComponent],
      providers: [provideTestApp(), dialog.providers],
    });
    const fixture = TestBed.createComponent(InstallGuideComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const steps = [...el.querySelectorAll<HTMLElement>('li')].map((li) => textOf(li).trim());
    return { el, steps, close: dialog.ref.close };
  }

  it('gives the steps in order and closes', () => {
    const { el, steps, close } = render({ steps: 'apple', push: true });
    expect(steps.map((s) => s.slice(0, 2))).toEqual(['1.', '2.', '3.', '4.']);
    expect(steps[1]).toContain('push.guide.add.title');
    expect(steps[3]).toContain('push.guide.turnOn.title');
    expect(textOf(el)).toContain('push.guide.why');
    clickButton(el, 'push.guide.done');
    expect(close).toHaveBeenCalled();
  });

  it('leaves notifications out when they only want the app there', () => {
    const { el, steps } = render({ steps: 'apple' });
    expect(steps).toHaveLength(3);
    expect(textOf(el)).toContain('installApp.why');
    expect(textOf(el)).not.toContain('push.guide.why');
  });

  it('has the steps of an Android browser', () => {
    const { el, steps } = render({ steps: 'menu' });
    expect(textOf(el)).toContain('installApp.title');
    expect(steps.map((s) => s.split('.title')[0])).toEqual([
      '1. installApp.menu',
      '2. installApp.add',
      '3. installApp.open',
    ]);
  });
});
