import { boardPost, practicePost } from '../../../../testing/board.fixtures';
import { looksForKey, postTitle, postWhen, stylesOf } from './board.utils';

describe('board texts', () => {
  const key = (k: string) => k;

  it('says what a post is about', () => {
    expect(postTitle(boardPost(), key)).toBe('Lindy Hop · Beginners');
    expect(postTitle(practicePost({ level: null }), key)).toBe('Lindy Hop · board.anyLevel');
  });

  it('says when it is', () => {
    expect(postWhen(boardPost(), 'en', key)).toBe('Tuesday 19:00–20:00 · Autumn');
    expect(postWhen(practicePost({ times: ['morning', 'evening'] }), 'en', key)).toBe(
      'Mon, Wed · board.times.morning, board.times.evening',
    );
  });

  it('says any day and time when they have no preference', () => {
    expect(postWhen(practicePost({ weekdays: [], times: [] }), 'en', key)).toBe(
      'board.anyDay · board.anyTime',
    );
  });

  it('says who they look for, by role only when it matters', () => {
    expect(looksForKey(boardPost())).toBe('board.looksFor.leader');
    expect(looksForKey(practicePost({ role: null }))).toBe('board.looksFor.person');
    expect(looksForKey(practicePost({ role: null, company: 'couples' }))).toBe(
      'board.looksFor.couples',
    );
  });

  it('lists each style once, by name', () => {
    const tango = { id: 9, name: 'Balboa', colour: null };
    const posts = [boardPost(), practicePost(), boardPost({ discipline: tango })];
    expect(stylesOf(posts).map((s) => s.name)).toEqual(['Balboa', 'Lindy Hop']);
  });
});
