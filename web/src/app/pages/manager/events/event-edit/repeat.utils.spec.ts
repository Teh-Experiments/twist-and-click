import { TestBed } from '@angular/core/testing';
import { DialogService } from '../../../../shared/dialog.service';
import { formDialogs } from '../../../../../testing/providers';
import { emptyDate } from './event-form.utils';
import { MAX_REPEATS, repeatDates, repeatDays } from './repeat.utils';

describe('repeatDays', () => {
  it('repeats every week or every two weeks until the last day', () => {
    expect(repeatDays('week', '2026-12-04', '2026-12-25')).toEqual([
      '2026-12-04',
      '2026-12-11',
      '2026-12-18',
      '2026-12-25',
    ]);
    expect(repeatDays('fortnight', '2026-12-04', '2026-12-31')).toEqual([
      '2026-12-04',
      '2026-12-18',
    ]);
  });

  it('repeats every month on the same weekday: the first Friday', () => {
    expect(repeatDays('month', '2026-12-04', '2027-03-31')).toEqual([
      '2026-12-04',
      '2027-01-01',
      '2027-02-05',
      '2027-03-05',
    ]);
  });

  it('uses the last weekday when the first date is the last of its month', () => {
    expect(repeatDays('month', '2026-12-27', '2027-03-31')).toEqual([
      '2026-12-27',
      '2027-01-31',
      '2027-02-28',
      '2027-03-28',
    ]);
  });

  it('takes a fifth weekday as the last one', () => {
    expect(repeatDays('month', '2026-10-29', '2027-01-31')).toEqual([
      '2026-10-29',
      '2026-11-26',
      '2026-12-31',
      '2027-01-28',
    ]);
  });

  it('stops at a limit and ignores days that make no sense', () => {
    expect(repeatDays('week', '2026-01-01', '2030-01-01')).toHaveLength(MAX_REPEATS);
    expect(repeatDays('month', '2026-01-01', '2040-01-01')).toHaveLength(MAX_REPEATS);
    expect(repeatDays('week', '2026-12-10', '2026-12-01')).toEqual([]);
    expect(repeatDays('week', '', '2026-12-01')).toEqual([]);
  });
});

describe('repeatDates', () => {
  function dialogs(...values: unknown[]) {
    const { provider, mock } = formDialogs(...values);
    TestBed.configureTestingModule({ providers: [provider] });
    return { dialogs: TestBed.inject(DialogService), open: mock.open };
  }

  it('suggests weekly dates for three months at the time of the last date', async () => {
    const { dialogs: d, open } = dialogs({
      every: 'week',
      from: '2026-12-04',
      until: '2026-12-18',
      starts_at: '20:00',
      ends_at: '22:00',
    });
    const last = { ...emptyDate('2026-12-04'), starts_at: '20:00', ends_at: '22:00' };
    const dates = await repeatDates(d, '2026-12-01', [last]);
    const value = open.mock.calls[0][1].value;
    expect(value).toEqual({
      every: 'week',
      from: '2026-12-04',
      until: '2027-03-05',
      starts_at: '20:00',
      ends_at: '22:00',
    });
    // The first date is already there.
    expect(dates?.map((x) => [x.starts_on, x.starts_at, x.ends_at])).toEqual([
      ['2026-12-11', '20:00', '22:00'],
      ['2026-12-18', '20:00', '22:00'],
    ]);
  });

  it('adds days without times, and nothing when closed', async () => {
    const { dialogs: d } = dialogs(
      { every: 'fortnight', from: '2026-12-04', until: '2026-12-18', ends_at: '22:00' },
      undefined,
    );
    const dates = await repeatDates(d, '2026-12-04', []);
    expect(dates?.map((x) => [x.starts_on, x.starts_at, x.ends_at])).toEqual([
      ['2026-12-04', '', ''],
      ['2026-12-18', '', ''],
    ]);
    expect(await repeatDates(d, '2026-12-04', [])).toBeUndefined();
  });

  it('adds the days before the last date too, and none that is there', async () => {
    const weekly = { every: 'week', from: '2026-12-04', until: '2026-12-18' };
    const { dialogs: d } = dialogs(weekly, { ...weekly, until: '2026-12-11' });
    const dates = [emptyDate('2026-12-11'), emptyDate('2027-03-05')];
    expect((await repeatDates(d, '', dates))?.map((x) => x.starts_on)).toEqual([
      '2026-12-04',
      '2026-12-18',
    ]);
    expect(await repeatDates(d, '', [emptyDate('2026-12-04'), ...dates])).toEqual([]);
  });
});
