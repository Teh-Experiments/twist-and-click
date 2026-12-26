import { TestBed } from '@angular/core/testing';
import { clickButton, provideDialog, provideTestApp, textOf } from '../../../../testing/providers';
import { InstallGuideComponent } from './install-guide.component';

describe('InstallGuideComponent', () => {
  it('gives the steps in order and closes', () => {
    const dialog = provideDialog({});
    TestBed.configureTestingModule({
      imports: [InstallGuideComponent],
      providers: [provideTestApp(), dialog.providers],
    });
    const fixture = TestBed.createComponent(InstallGuideComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const steps = [...el.querySelectorAll<HTMLElement>('li')].map((li) => textOf(li).trim());
    expect(steps.map((s) => s.slice(0, 2))).toEqual(['1.', '2.', '3.', '4.']);
    expect(steps[1]).toContain('push.guide.add.title');
    clickButton(el, 'push.guide.done');
    expect(dialog.ref.close).toHaveBeenCalled();
  });
});
