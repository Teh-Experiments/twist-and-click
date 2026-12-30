import { TranslateService } from '@ngx-translate/core';
import { TermWrapUp } from '../../../core/models/engagement.model';
import { countKey } from '../../../shared/labels.utils';
import { duration } from '../progress/progress.utils';

/** Drawing a student's term as a picture to keep or share (1080 × 1350, a phone post). */

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1350;
const PAD = 96;

/** The colours and fonts of the school's look, as the page has them. */
export interface CardTheme {
  stage: string;
  glow: string;
  text: string;
  muted: string;
  line: string;
  display: string;
  sans: string;
}

/** Everything the picture says, already in the student's language. */
export interface CardText {
  school: string;
  eyebrow: string;
  title: string;
  hero: string;
  heroLabel: string;
  tiles: { value: string; label: string }[];
  note: string | null;
}

/** What a student's term card says, in their language. */
export function cardText(w: TermWrapUp, lang: string, translate: TranslateService): CardText {
  const t = (key: string, p: Record<string, unknown> = {}) => translate.instant(key, p) as string;
  const first = w.name.split(' ')[0];
  const weeks = w.longest_run;
  const badges = w.badges.length;
  const tiles = [
    { value: duration(w.summary.minutes, lang), label: t('wrapUp.time') },
    w.top_style
      ? { value: w.top_style.name, label: t('wrapUp.topStyle') }
      : { value: String(w.summary.spots), label: t('wrapUp.spots') },
    { value: t(countKey('wrapUp.weeks', weeks), { n: weeks }), label: t('wrapUp.run') },
    badges
      ? { value: String(badges), label: t(countKey('wrapUp.badges', badges)) }
      : { value: String(w.summary.spots), label: t('wrapUp.spots') },
  ];
  return {
    school: w.school,
    eyebrow: t(w.term.finished ? 'wrapUp.eyebrow' : 'wrapUp.eyebrowSoFar'),
    title: t('wrapUp.title', { name: first, term: w.term.name }),
    hero: String(w.summary.danced),
    heroLabel: t(countKey('wrapUp.danced', w.summary.danced)),
    tiles,
    note: w.goal
      ? t(countKey(w.goal.reached ? 'wrapUp.goalReached' : 'wrapUp.goal', w.goal.classes), {
          n: w.goal.classes,
        })
      : null,
  };
}

/** The part of a canvas context the picture needs (so tests can pass a fake). */
export type CardContext = Pick<
  CanvasRenderingContext2D,
  | 'fillStyle'
  | 'strokeStyle'
  | 'lineWidth'
  | 'lineCap'
  | 'font'
  | 'textBaseline'
  | 'globalAlpha'
  | 'fillRect'
  | 'fillText'
  | 'measureText'
  | 'beginPath'
  | 'arc'
  | 'stroke'
>;

/**
 * Sets the largest font, from `size` down to `min` px, at which the text fits
 * the width, so a figure such as "12 weeks" is never cut.
 */
export function fitFont(
  ctx: Pick<CardContext, 'measureText' | 'font'>,
  text: string,
  width: number,
  font: (px: number) => string,
  size: number,
  min: number,
): void {
  let px = size;
  ctx.font = font(px);
  while (px > min && ctx.measureText(text).width > width) {
    px -= 2;
    ctx.font = font(px);
  }
}

/** Splits text into lines no wider than the width, word by word. */
export function wrapLines(
  ctx: Pick<CardContext, 'measureText'>,
  text: string,
  width: number,
): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > width) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** Draws the card: the school, the term, the classes danced big, four figures and the goal. */
export function drawTermCard(ctx: CardContext, t: CardText, theme: CardTheme): void {
  const inner = CARD_WIDTH - PAD * 2;
  ctx.fillStyle = theme.stage;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // Rings in the corner, like the Progress page's.
  ctx.strokeStyle = theme.glow;
  ctx.lineCap = 'round';
  [300, 220, 140].forEach((r, i) => {
    ctx.globalAlpha = 0.16 + i * 0.1;
    ctx.lineWidth = 28;
    ctx.beginPath();
    ctx.arc(CARD_WIDTH - 40, 40, r, Math.PI * 0.5, Math.PI * (1 + 0.15 * (i + 1)));
    ctx.stroke();
  });
  ctx.globalAlpha = 1;

  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = theme.muted;
  ctx.font = `600 34px ${theme.sans}`;
  ctx.fillText(t.school, PAD, PAD + 34);

  ctx.fillStyle = theme.glow;
  ctx.font = `600 30px ${theme.display}`;
  ctx.fillText(t.eyebrow.toUpperCase(), PAD, 300);

  ctx.fillStyle = theme.text;
  ctx.font = `700 64px ${theme.display}`;
  let y = 380;
  for (const line of wrapLines(ctx, t.title, inner).slice(0, 2)) {
    ctx.fillText(line, PAD, y);
    y += 78;
  }

  ctx.fillStyle = theme.glow;
  ctx.font = `700 240px ${theme.display}`;
  ctx.fillText(t.hero, PAD - 8, y + 210);
  ctx.fillStyle = theme.text;
  ctx.font = `600 44px ${theme.sans}`;
  ctx.fillText(t.heroLabel, PAD, y + 280);

  // Four figures, two by two, under a line.
  const top = y + 350;
  ctx.fillStyle = theme.line;
  ctx.fillRect(PAD, top, inner, 3);
  t.tiles.slice(0, 4).forEach((tile, i) => {
    const x = PAD + (i % 2) * (inner / 2);
    const ty = top + 90 + Math.floor(i / 2) * 170;
    ctx.fillStyle = theme.text;
    fitFont(ctx, tile.value, inner / 2 - 30, (px) => `700 ${px}px ${theme.display}`, 58, 30);
    ctx.fillText(tile.value, x, ty);
    ctx.fillStyle = theme.muted;
    ctx.font = `500 32px ${theme.sans}`;
    ctx.fillText(tile.label, x, ty + 50);
  });

  if (t.note) {
    ctx.fillStyle = theme.glow;
    ctx.font = `600 36px ${theme.sans}`;
    ctx.fillText(t.note, PAD, CARD_HEIGHT - PAD);
  }
}

/**
 * The school's colours and fonts as the page draws them: read from a
 * hidden element, so the browser resolves the colour formulas.
 */
export function readTheme(doc: Document): CardTheme {
  const probe = doc.createElement('div');
  probe.className = 'bg-stage text-glow border-stage-line';
  probe.style.display = 'none';
  doc.body.appendChild(probe);
  const css = getComputedStyle(probe);
  const root = getComputedStyle(doc.documentElement);
  const theme: CardTheme = {
    stage: css.backgroundColor || '#1b1530',
    glow: css.color || '#c9b8ff',
    text: '#ffffff',
    muted: 'rgba(255, 255, 255, 0.72)',
    line: css.borderTopColor || 'rgba(255, 255, 255, 0.3)',
    display: root.getPropertyValue('--font-display').trim() || 'sans-serif',
    sans: root.getPropertyValue('--font-sans').trim() || 'sans-serif',
  };
  probe.remove();
  return theme;
}
