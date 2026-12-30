import { TestBed } from '@angular/core/testing';
import { boardOptions } from '../../../../../testing/board.fixtures';
import {
  choose,
  clickButton,
  mockNotify,
  mockService,
  optionsOf,
  provideDialog,
  provideTestApp,
  settle,
  submit,
  textOf,
} from '../../../../../testing/providers';
import { BoardApiService } from '../../../../core/board-api.service';
import { BoardOptions } from '../../../../core/models/board.model';
import { BulletinBoardService } from '../../../../core/bulletin-board.service';
import { PostDialogComponent } from './post-dialog.component';

describe('PostDialogComponent', () => {
  async function render(options: Partial<BoardOptions> = {}, asked = vi.fn()) {
    const post = vi.fn().mockResolvedValue(undefined);
    const api = mockService(BoardApiService, {
      options: asked.mockResolvedValue(boardOptions(options)),
    });
    const board = mockService(BulletinBoardService, { post });
    const dialog = provideDialog({});
    const notify = mockNotify();
    TestBed.configureTestingModule({
      providers: [
        provideTestApp(),
        api.provider,
        board.provider,
        dialog.providers,
        notify.provider,
      ],
    });
    const fixture = TestBed.createComponent(PostDialogComponent);
    await settle(fixture);
    return { fixture, el: fixture.nativeElement as HTMLElement, post, ref: dialog.ref };
  }

  it('posts a class with its term and what they dance', async () => {
    const { fixture, el, post, ref } = await render();
    choose(el, '#post-class', 'Autumn');
    choose(el, '#post-role', 'board.looksFor.follower');
    submit(el);
    await settle(fixture);
    expect(post).toHaveBeenCalledWith({
      kind: 'class',
      role: 'follower',
      dance_class_id: 10,
      term_id: 7,
    });
    expect(ref.close).toHaveBeenCalledWith(true);
  });

  it('asks for what is missing instead of posting', async () => {
    const { fixture, el, post } = await render();
    submit(el);
    await settle(fixture);
    expect(textOf(el).match(/validation\.required/g)).toHaveLength(2);
    clickButton(el, 'board.form.kinds.practice');
    await settle(fixture);
    submit(el);
    await settle(fixture);
    expect(textOf(el).match(/validation\.required/g)).toHaveLength(1);
    expect(post).not.toHaveBeenCalled();
  });

  it('posts what to practise, when and what for, with any level at first', async () => {
    const { fixture, el, post } = await render();
    clickButton(el, 'board.form.kinds.practice');
    await settle(fixture);
    choose(el, '#post-style', 'Lindy Hop');
    choose(el, '#post-level', 'Advanced');
    await settle(fixture);
    choose(el, '#post-role', 'board.looksFor.both');
    clickButton(el, 'Lun');
    clickButton(el, 'board.times.evening');
    clickButton(el, 'board.goals.social');
    submit(el);
    await settle(fixture);
    expect(post).toHaveBeenCalledWith({
      kind: 'practice',
      company: 'person',
      role: 'both',
      discipline_id: 1,
      level_id: 2,
      weekdays: [1],
      times: ['evening'],
      goals: ['social'],
    });
  });

  it('asks for no role in a style danced alone, and forgets the level of the style before', async () => {
    const { fixture, el, post } = await render({ classes: [] });
    expect(el.querySelector('[data-testid="no-classes"]')).not.toBeNull();
    choose(el, '#post-style', 'Lindy Hop');
    choose(el, '#post-role', 'board.looksFor.leader');
    choose(el, '#post-level', 'Advanced');
    choose(el, '#post-style', 'Solo jazz');
    await settle(fixture);
    expect(el.querySelector('#post-role')).toBeNull();
    expect(optionsOf(el, '#post-level')).toEqual(['board.anyLevel', 'Open']);
    clickButton(el, 'Lun');
    clickButton(el, 'board.times.morning');
    submit(el);
    await settle(fixture);
    expect(post).toHaveBeenCalledWith(
      expect.objectContaining({ role: null, level_id: null, discipline_id: 2 }),
    );
  });

  it('looks for a group with no preference of day or time, and asks for no role', async () => {
    const { fixture, el, post } = await render({ classes: [] });
    choose(el, '#post-style', 'Lindy Hop');
    choose(el, '#post-company', 'board.form.companies.group');
    await settle(fixture);
    expect(el.querySelector('#post-role')).toBeNull();
    clickButton(el, 'board.goals.choreography');
    submit(el);
    await settle(fixture);
    expect(post).toHaveBeenCalledWith({
      kind: 'practice',
      company: 'group',
      role: null,
      discipline_id: 1,
      level_id: null,
      weekdays: [],
      times: [],
      goals: ['choreography'],
    });
  });

  it('offers couples only in a style danced with a partner', async () => {
    const { fixture, el } = await render({ classes: [] });
    choose(el, '#post-style', 'Lindy Hop');
    choose(el, '#post-company', 'board.form.companies.couples');
    choose(el, '#post-style', 'Solo jazz');
    await settle(fixture);
    expect(textOf(el.querySelector('#post-company')!)).toContain('board.form.companies.person');
    expect(optionsOf(el, '#post-company')).toHaveLength(2);
  });

  it('starts on the only style there is', async () => {
    const { el } = await render({ classes: [], styles: [boardOptions().styles[0]] });
    expect(textOf(el.querySelector('#post-style')!)).toContain('Lindy Hop');
  });

  it('says why it was refused and stays open', async () => {
    const { fixture, el, post, ref } = await render();
    post.mockRejectedValue(new Error('nope'));
    choose(el, '#post-class', 'Autumn');
    choose(el, '#post-role', 'board.looksFor.leader');
    submit(el);
    await settle(fixture);
    expect(el.querySelector('[role="alert"]')).not.toBeNull();
    expect(ref.close).not.toHaveBeenCalled();
    clickButton(el, 'common.cancel');
    expect(ref.close).toHaveBeenCalledWith(false);
  });

  it('tries again when the options could not be loaded', async () => {
    const { fixture, el } = await render({}, vi.fn().mockRejectedValueOnce(new Error('down')));
    expect(el.querySelector('form')).toBeNull();
    clickButton(el, 'common.tryAgain');
    await settle(fixture);
    expect(el.querySelector('form')).not.toBeNull();
  });
});
