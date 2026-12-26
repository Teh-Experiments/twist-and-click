import { TestBed } from '@angular/core/testing';
import { provideTestApp, textOf } from '../../../../../../testing/providers';
import { ChangeStepComponent } from './change-step.component';

describe('ChangeStepComponent', () => {
  function render(inputs: Record<string, unknown> = {}) {
    TestBed.configureTestingModule({
      imports: [ChangeStepComponent],
      providers: [provideTestApp()],
    });
    const fixture = TestBed.createComponent(ChangeStepComponent);
    const set = (values: Record<string, unknown>) => {
      for (const [key, value] of Object.entries(values)) fixture.componentRef.setInput(key, value);
      fixture.detectChanges();
    };
    set({ number: 2, heading: 'Who goes on?', summary: 'All answered', ...inputs });
    const el = fixture.nativeElement as HTMLElement;
    const button = el.querySelector('button')!;
    return { el, set, button, open: () => button.getAttribute('aria-expanded') === 'true' };
  }

  it('shows its number while it is to do, and folds to its summary once it is done', () => {
    const { el, set, open } = render();
    expect(textOf(el)).toContain('2');
    expect(textOf(el)).not.toContain('All answered');
    expect(open()).toBe(true);
    set({ done: true });
    expect(textOf(el)).toContain('All answered');
    expect(open()).toBe(false);
  });

  it('opens and folds by its heading', () => {
    const { button, set, open } = render({ done: true });
    button.click();
    set({});
    expect(open()).toBe(true);
  });

  it('can stay open when it becomes done, but starts folded if it was done before', () => {
    const { set, open } = render({ keepOpen: true });
    set({ done: true });
    expect(open()).toBe(true);
    TestBed.resetTestingModule();
    expect(render({ keepOpen: true, done: true }).open()).toBe(false);
  });
});
