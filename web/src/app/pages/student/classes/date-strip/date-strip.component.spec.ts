import { TestBed } from '@angular/core/testing';
import { BrnTooltip } from '@spartan-ng/brain/tooltip';
import { By } from '@angular/platform-browser';
import { provideTestApp, textOf } from '../../../../../testing/providers';
import { myClass } from '../../../../../testing/student-classes.fixtures';
import { DateStripComponent } from './date-strip.component';

describe('DateStripComponent', () => {
  function render(dates?: ReturnType<typeof myClass>['dates']) {
    TestBed.configureTestingModule({
      imports: [DateStripComponent],
      providers: [provideTestApp()],
    });
    const fixture = TestBed.createComponent(DateStripComponent);
    fixture.componentRef.setInput('dates', dates);
    fixture.detectChanges();
    const tips = fixture.debugElement
      .queryAll(By.directive(BrnTooltip))
      .map((d) => d.injector.get(BrnTooltip).brnTooltip());
    return { el: fixture.nativeElement as HTMLElement, tips };
  }

  it('draws a square per date and says it in words', () => {
    const { el, tips } = render(myClass().dates);
    const marks = [...el.querySelectorAll('[data-mark]')].map((s) => s.getAttribute('data-mark'));
    expect(marks).toEqual(['danced', 'missed', 'missed', 'cancelled', 'ahead', 'away']);
    expect(el.querySelector('[role="img"]')!.getAttribute('aria-label')).toBe('myClasses.strip');
    expect(tips.length).toBe(6);
    expect(tips[0]).toBe('1 dic · myClasses.marks.danced');
  });

  it('is the legend without dates', () => {
    const { el } = render();
    expect(el.querySelectorAll('li').length).toBe(5);
    expect(textOf(el)).toContain('myClasses.marks.away');
  });
});
