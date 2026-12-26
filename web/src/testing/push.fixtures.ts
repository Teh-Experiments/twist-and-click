import { Notice } from '../app/core/models/notice.model';
import { NoticeChoice, NoticeGroup, PushDevice, PushStatus } from '../app/core/models/push.model';

export const pushDevice = (over: Partial<PushDevice> = {}): PushDevice => ({
  id: 5,
  name: 'Chrome · Android',
  added_at: '2026-12-20T10:00:00Z',
  ...over,
});

export const noticeChoice = (
  group: NoticeGroup = 'spots',
  over: Partial<NoticeChoice> = {},
): NoticeChoice => ({ group, push: true, email: false, can_be_off: false, ...over });

export const notice = (over: Partial<Notice> = {}): Notice => ({
  id: 1,
  group: 'spots',
  title: 'A spot opened',
  body: 'Lindy hop needs a leader today at 20:00.',
  lines: [],
  note: null,
  path: 'student/spots',
  at: '2026-12-25T10:00:00Z',
  ...over,
});

export const pushStatus = (over: Partial<PushStatus> = {}): PushStatus => ({
  enabled: true,
  key: 'BKey',
  devices: [],
  gone: [],
  choices: [noticeChoice()],
  ...over,
});
