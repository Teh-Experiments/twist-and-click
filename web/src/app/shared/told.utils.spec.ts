import { TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';
import { mockNotify, provideTestApp } from '../../testing/providers';
import { NotifyService } from '../core/notify.service';
import { sayTold, Told } from './told.utils';

describe('sayTold', () => {
  function say(told: Told | null) {
    TestBed.resetTestingModule();
    const notify = mockNotify();
    TestBed.configureTestingModule({ providers: [provideTestApp(), notify.provider] });
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('en', {
      told: {
        students: { one: '{{n}} student', other: '{{n}} students' },
        teachers: { one: '{{n}} teacher', other: '{{n}} teachers' },
        both: '{{students}} and {{teachers}}',
      },
    });
    translate.use('en');
    sayTold(TestBed.inject(NotifyService), translate, 'session.moved', told);
    return notify.mock;
  }
  const told = (sent: number, teachers?: number) => ({ sent, teachers, mail_configured: true });

  it.each([
    [told(3, 1), '3 students and 1 teacher'],
    [told(1, 2), '1 student and 2 teachers'],
    [told(1), '1 student'],
    [told(0, 1), '1 teacher'],
  ])('counts students and teachers each on their own', (emails, who) => {
    expect(say(emails).success).toHaveBeenCalledWith('session.movedTold', { who });
  });

  it('says when nobody had to be told, or nobody could be', () => {
    expect(say(null).success).toHaveBeenCalledWith('common.saved');
    expect(say(told(0, 0)).success).toHaveBeenCalledWith('told.nobody');
    const off = say({ sent: 0, teachers: 0, mail_configured: false });
    expect(off.error).toHaveBeenCalledWith(null, 'session.movedMailOff');
  });
});
