import { EventKind } from '../../core/models/event.model';
import { Tone } from '../ui/tone.utils';

/** Each kind of event: its icon and pastel, in the order the form lists them. */
export const EVENT_KINDS: { kind: EventKind; icon: string; tone: Tone }[] = [
  { kind: 'social', icon: 'iconoirMusicNote', tone: 'brand' },
  { kind: 'party', icon: 'iconoirGlassHalfAlt', tone: 'pink' },
  { kind: 'practice', icon: 'iconoirRepeat', tone: 'mint' },
  { kind: 'workshop', icon: 'iconoirLearning', tone: 'sky' },
  { kind: 'festival', icon: 'iconoirThreeStars', tone: 'peach' },
  { kind: 'open_class', icon: 'iconoirGroup', tone: 'mint' },
  { kind: 'talk', icon: 'iconoirMicrophone', tone: 'sky' },
  { kind: 'show', icon: 'iconoirBrightStar', tone: 'peach' },
  { kind: 'other', icon: 'iconoirCalendar', tone: 'muted' },
];

export function kindInfo(kind: EventKind): { kind: EventKind; icon: string; tone: Tone } {
  return EVENT_KINDS.find((k) => k.kind === kind) ?? EVENT_KINDS[EVENT_KINDS.length - 1];
}
