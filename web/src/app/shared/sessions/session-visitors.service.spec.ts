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
    open.mock.calls[0][1].fields as { key: string; hint?: string }[];

  it('asks for a name, a role and a note, and saves them', async () => {
    const { service, open } = setup(formDialogs({ name: 'Inês', role: 'leader', note: '' }));
    const save = vi.fn().mockResolvedValue({ data: { id: 80 } });
    expect(await service.add(sessionDetail(), save)).toBe(true);
    expect(fields(open).map((f) => f.key)).toEqual(['name', 'role', 'note']);
    expect(fields(open)[0].hint).toBe('visitors.help');
    expect(save).toHaveBeenCalledWith({ name: 'Inês', role: 'leader', note: null });
  });

  it('asks for no role in a class danced alone, and saves nothing when closed', async () => {
    const { service, open } = setup();
    const save = vi.fn();
    const solo = sessionDetail({
      class: classSummary({ discipline: { id: 2, name: 'Tap', partnered: false } }),
    });
    expect(await service.add(solo, save)).toBe(false);
    expect(fields(open).map((f) => f.key)).toEqual(['name', 'note']);
    expect(save).not.toHaveBeenCalled();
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
