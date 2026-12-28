import { TestBed } from '@angular/core/testing';
import { classSummary, counts, sessionDetail, visitor } from '../../../testing/fixtures';
import { formDialogs, mockDialogs, provideTestApp } from '../../../testing/providers';
import { SessionVisitorsService } from './session-visitors.service';

describe('SessionVisitorsService', () => {
  function setup(dialogs = formDialogs()) {
    TestBed.configureTestingModule({ providers: [provideTestApp(), dialogs.provider] });
    return { service: TestBed.inject(SessionVisitorsService), open: dialogs.mock.open };
  }
  const fields = (open: ReturnType<typeof setup>['open']) =>
    open.mock.calls[0][1].fields as {
      key: string;
      hint?: string;
      required?: boolean;
    }[];

  it('asks for a name, a role, a price and a note, and saves them', async () => {
    const { service, open } = setup(
      formDialogs({ name: 'Inês', role: 'leader', price: 9, note: '' }),
    );
    const save = vi.fn().mockResolvedValue({ data: { id: 80 } });
    expect(await service.add(sessionDetail(), save)).toBe(true);
    expect(fields(open).map((f) => f.key)).toEqual(['name', 'role', 'price', 'note']);
    expect(fields(open)[0].hint).toBe('visitors.help');
    expect(save).toHaveBeenCalledWith({ name: 'Inês', role: 'leader', price: 9, note: null });
  });

  it('asks for no role in a class danced alone, and saves nothing when closed', async () => {
    const { service, open } = setup();
    const save = vi.fn();
    // A teacher's: without prices.
    const solo = sessionDetail({
      visit_price: undefined,
      class: classSummary({ discipline: { id: 2, name: 'Tap', partnered: false } }),
    });
    expect(await service.add(solo, save)).toBe(false);
    expect(fields(open).map((f) => f.key)).toEqual(['name', 'note']);
    expect(save).not.toHaveBeenCalled();
  });

  it('needs a price only when the class has none for a single class', async () => {
    const at = async (visit_price: number | null) => {
      TestBed.resetTestingModule();
      const { service, open } = setup();
      await service.add(sessionDetail({ visit_price }), vi.fn());
      const { required, hint } = fields(open).find((f) => f.key === 'price')!;
      return [required, hint];
    };
    expect(await at(12)).toEqual([false, 'visitors.priceOfClass']);
    expect(await at(0)).toEqual([false, 'visitors.priceOfClass']);
    expect(await at(null)).toEqual([true, 'visitors.priceNeeded']);
  });

  it('changes what a visitor pays, starting from their own price', async () => {
    const { service, open } = setup(formDialogs({ price: 8 }, undefined));
    const save = vi.fn().mockResolvedValue(null);
    const change = () => service.changePrice(sessionDetail(), visitor({ price: 5 }), save);
    expect(await change()).toBe(true);
    expect(open.mock.calls[0][1]).toMatchObject({ value: { price: 5 } });
    expect(save).toHaveBeenCalledWith(8);
    expect(await change()).toBe(false);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('says that the room is full, and still lets them in', async () => {
    const at = async (room_capacity: number) => {
      TestBed.resetTestingModule();
      const { service, open } = setup(formDialogs({ name: 'Inês', role: 'both', note: 'Lyon' }));
      const saved = await service.add(sessionDetail({ room_capacity, counts: counts() }), vi.fn());
      return [saved, fields(open)[0].hint];
    };
    expect(await at(11)).toEqual([true, 'visitors.help']);
    expect(await at(10)).toEqual([true, 'visitors.help visitors.full.other']);
  });

  it('asks before taking someone off the list', async () => {
    const { service, open } = setup(mockDialogs(true));
    expect(await service.confirmRemoval(visitor())).toBe(true);
    expect(open.mock.calls[0][1]).toMatchObject({ confirm: 'visitors.remove' });
  });
});
