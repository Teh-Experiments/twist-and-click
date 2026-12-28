import { TestBed } from '@angular/core/testing';
import { boardPost, practicePost } from '../../../../../testing/board.fixtures';
import { provideTestApp, textOf } from '../../../../../testing/providers';
import { BoardPost } from '../../../../core/models/board.model';
import { PostDetailsComponent } from './post-details.component';

describe('PostDetailsComponent', () => {
  function render(post: BoardPost) {
    TestBed.configureTestingModule({ providers: [provideTestApp()] });
    const fixture = TestBed.createComponent(PostDetailsComponent);
    fixture.componentRef.setInput('post', post);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('says the class, when it is and who they look for', () => {
    const el = render(boardPost());
    expect(textOf(el)).toContain('Lindy Hop · Beginners');
    expect(textOf(el)).toContain('19:00–20:00 · Autumn');
    expect(textOf(el)).toContain('board.looksFor.leader');
    expect(el.querySelector('[data-testid="goals"]')).toBeNull();
  });

  it('says what to practise for, and that they look for a group', () => {
    const el = render(
      practicePost({ role: null, company: 'group', goals: ['technique', 'social'] }),
    );
    expect(textOf(el)).toContain('board.goals.technique');
    expect(textOf(el)).toContain('board.goals.social');
    expect(textOf(el)).toContain('board.looksFor.group');
  });
});
