import { TestBed } from '@angular/core/testing';
import { SkinsApiService } from '../../../../../core/skins-api.service';
import { ThemeService } from '../../../../../core/theme.service';
import { mockService } from '../../../../../../testing/providers';
import { skin, skinList } from '../../../../../../testing/skins.fixtures';
import { SkinsService } from './skins.service';

describe('SkinsService', () => {
  function create() {
    const api = mockService(SkinsApiService, {
      list: skinList({ problems: [{ folder: 'x', problem: 'No.' }], can_import: false }),
      import: skin(),
      remove: undefined,
    });
    TestBed.configureTestingModule({ providers: [SkinsService, api.provider] });
    const addSkin = vi.spyOn(TestBed.inject(ThemeService), 'addSkin');
    return { service: TestBed.inject(SkinsService), api: api.mock, addSkin };
  }

  it('lists the default look first and gets every skin ready to wear', async () => {
    const { service, addSkin } = create();
    expect(service.skins().map((s) => s.id)).toEqual(['escenario']);
    await service.load();
    expect(service.skins().map((s) => s.id)).toEqual(['escenario', 'bosque', 'neon']);
    expect(addSkin.mock.calls.map(([id]) => id)).toEqual(['bosque', 'neon']);
    expect(service.problems()).toEqual([{ folder: 'x', problem: 'No.' }]);
    expect(service.canImport()).toBe(false);
    expect(service.find('neon').name).toBe('Neon');
    expect(service.find('gone').id).toBe('escenario');
  });

  it('reads the list again after adding or removing one', async () => {
    const { service, api } = create();
    const zip = new File(['x'], 'neon.zip');
    expect((await service.import(zip)).id).toBe('neon');
    expect(api.import).toHaveBeenCalledWith(zip);
    await service.remove(skin());
    expect(api.remove).toHaveBeenCalledWith('neon');
    expect(api.list).toHaveBeenCalledTimes(2);
  });
});
