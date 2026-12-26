import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { term } from '../../../../testing/fixtures';
import { mockDialogs, mockService, provideTestApp } from '../../../../testing/providers';
import { SetupApiService } from '../../../core/setup-api.service';
import { TermSavingService } from './term-saving.service';

describe('TermSavingService', () => {
  const conflict = new HttpErrorResponse({
    status: 409,
    error: { message: 'Takes 3 students out', confirm_required: true },
  });

  function setup(...answers: boolean[]) {
    const api = mockService(SetupApiService, { updateTerm: term({ id: 7 }), deleteTerm: null });
    TestBed.configureTestingModule({
      providers: [provideTestApp(), api.provider, mockDialogs(...answers).provider],
    });
    return { service: TestBed.inject(TermSavingService), api: api.mock };
  }

  it('saves new dates at once when nobody loses anything', async () => {
    const { service, api } = setup();
    expect(await service.update(7, { name: 'T' })).toEqual(term({ id: 7 }));
    expect(api.updateTerm).toHaveBeenCalledWith(7, { name: 'T' });
  });

  it('asks before new dates or deleting take students out', async () => {
    const { service, api } = setup(false, true, true);
    api.updateTerm.mockRejectedValueOnce(conflict).mockRejectedValueOnce(conflict);
    expect(await service.update(7, { name: 'T' })).toBe(false);
    await service.update(7, { name: 'T' });
    expect(api.updateTerm).toHaveBeenLastCalledWith(7, { name: 'T', confirm: true });
    api.deleteTerm.mockRejectedValueOnce(conflict);
    expect(await service.remove(7)).not.toBe(false);
    expect(api.deleteTerm).toHaveBeenLastCalledWith(7, true);
  });
});
