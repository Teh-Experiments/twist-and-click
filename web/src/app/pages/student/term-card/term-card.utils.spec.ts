import {
  CardContext,
  CardText,
  drawTermCard,
  fitFont,
  readTheme,
  wrapLines,
} from './term-card.utils';

/** A canvas context that records what is written, each character 10 px wide. */
function fakeContext() {
  const texts: string[] = [];
  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 0,
    lineCap: 'butt',
    font: '',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    fillRect: vi.fn(),
    fillText: vi.fn((t: string) => texts.push(t)),
    measureText: (t: string) => ({ width: t.length * 10 }),
    beginPath: vi.fn(),
    arc: vi.fn(),
    stroke: vi.fn(),
  };
  return { ctx: ctx as unknown as CardContext, texts };
}

const TEXT: CardText = {
  school: 'Swing Lab',
  eyebrow: 'My term',
  title: "Fede's January",
  hero: '12',
  heroLabel: 'classes danced',
  tiles: [
    { value: '12 h', label: 'on the floor' },
    { value: 'Lindy hop', label: 'most danced style' },
    { value: '4 weeks', label: 'longest run' },
    { value: '3', label: 'badges earned' },
  ],
  note: 'Goal of 10 classes: reached!',
};

describe('term card drawing', () => {
  it('shrinks a figure until it fits, down to a smallest size', () => {
    const ctx = { font: '', measureText: (t: string) => ({ width: t.length * px(ctx.font) }) };
    const px = (f: string) => Number(/(\d+)px/.exec(f)?.[1]);
    fitFont(ctx as unknown as CardContext, '12 weeks', 400, (n) => `700 ${n}px X`, 58, 30);
    expect(ctx.font).toBe('700 50px X');
    fitFont(
      ctx as unknown as CardContext,
      'a very long style name',
      100,
      (n) => `${n}px X`,
      58,
      30,
    );
    expect(ctx.font).toBe('30px X');
  });

  it('wraps words into lines that fit', () => {
    const { ctx } = fakeContext();
    expect(wrapLines(ctx, 'one two three four', 100)).toEqual(['one two', 'three four']);
    expect(wrapLines(ctx, '  ', 90)).toEqual([]);
  });

  it('writes every part of the card', () => {
    const { ctx, texts } = fakeContext();
    const theme = readTheme(document);
    drawTermCard(ctx, TEXT, theme);
    expect(texts).toEqual([
      'Swing Lab',
      'MY TERM',
      "Fede's January",
      '12',
      'classes danced',
      '12 h',
      'on the floor',
      'Lindy hop',
      'most danced style',
      '4 weeks',
      'longest run',
      '3',
      'badges earned',
      'Goal of 10 classes: reached!',
    ]);
    expect(ctx.arc).toHaveBeenCalledTimes(3);

    const bare = fakeContext();
    drawTermCard(bare.ctx, { ...TEXT, note: null }, theme);
    expect(bare.texts).not.toContain(TEXT.note);
  });

  it('reads the colours from the page and leaves nothing behind', () => {
    const theme = readTheme(document);
    expect(theme.text).toBe('#ffffff');
    expect(theme.display).toBeTruthy();
    expect(document.querySelector('.bg-stage')).toBeNull();
  });
});
