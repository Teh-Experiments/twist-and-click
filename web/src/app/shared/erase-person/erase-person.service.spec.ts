import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideTestApp } from '../../../testing/providers';
import { ErasePersonService } from './erase-person.service';

describe('ErasePersonService', () => {
  it("deletes one person's data, sending the manager's password in the body", async () => {
    TestBed.configureTestingModule({ providers: [provideTestApp()] });
    const erased = TestBed.inject(ErasePersonService).erase(20, 'secret');
    const call = TestBed.inject(HttpTestingController).expectOne({
      method: 'DELETE',
      url: 'api/manager/users/20/personal-data',
    });
    expect(call.request.body).toEqual({ current_password: 'secret' });
    call.flush(null);
    await expect(erased).resolves.toBeNull();
  });
});
