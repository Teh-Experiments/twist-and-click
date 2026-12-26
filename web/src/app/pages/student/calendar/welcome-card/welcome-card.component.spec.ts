import { TestBed } from '@angular/core/testing';
import { SessionService } from '../../../../core/session.service';
import { studentUser } from '../../../../../testing/fixtures';
import { clickButton, provideTestApp, textOf } from '../../../../../testing/providers';
import { WelcomeCardComponent } from './welcome-card.component';

describe('WelcomeCardComponent', () => {
  function render(isNew: boolean) {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideTestApp()] });
    TestBed.inject(SessionService).user.set({ ...studentUser, is_new: isNew });
    const fixture = TestBed.createComponent(WelcomeCardComponent);
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }
  afterEach(() => localStorage.clear());

  it('tells someone new how the app works, until they close it', () => {
    const { fixture, el } = render(true);
    expect(textOf(el)).toContain('welcome.nothing');
    clickButton(el, 'welcome.ok');
    fixture.detectChanges();
    expect(textOf(el).trim()).toBe('');
    expect(textOf(render(true).el).trim()).toBe('');
  });

  it('is not there for someone who knows it', () => {
    expect(textOf(render(false).el).trim()).toBe('');
  });
});
