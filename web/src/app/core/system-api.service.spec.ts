import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideTestApp } from '../../testing/providers';
import { itCalls } from '../../testing/api-calls';
import { SystemApiService } from './system-api.service';

describe('SystemApiService', () => {
  itCalls(SystemApiService, [
    ['system', (a) => a.system(), 'GET', 'manager/system'],
    ['updateDatabase', (a) => a.updateDatabase(), 'POST', 'manager/system/update', {}],
    [
      'saveMail',
      (a) => a.saveMail({ mail_host: 'h' } as never),
      'PUT',
      'manager/system/mail',
      { mail_host: 'h' },
    ],
    ['sendTestEmail', (a) => a.sendTestEmail(), 'POST', 'manager/system/test-email', {}],
    [
      'removeDemoData',
      (a) => a.removeDemoData('secret'),
      'DELETE',
      'manager/system/demo-data',
      { current_password: 'secret' },
    ],
    ['outbox', (a) => a.outbox(), 'GET', 'manager/system/outbox'],
    ['outbox of a status', (a) => a.outbox('failed'), 'GET', 'manager/system/outbox?status=failed'],
    ['retryOutbox', (a) => a.retryOutbox(), 'POST', 'manager/system/outbox/retry', {}],
    ['createBackup', (a) => a.createBackup(), 'POST', 'manager/system/backups', {}],
    [
      'restoreBackup',
      (a) => a.restoreBackup('b.gz', 'secret'),
      'POST',
      'manager/system/backups/b.gz/restore',
      { current_password: 'secret' },
    ],
    [
      'deleteBackup',
      (a) => a.deleteBackup('b.gz', 'secret'),
      'DELETE',
      'manager/system/backups/b.gz',
      { current_password: 'secret' },
    ],
    ['setHttps', (a) => a.setHttps(true), 'PUT', 'manager/system/https', { enabled: true }],
    [
      'setUpdateCheck',
      (a) => a.setUpdateCheck(false),
      'PUT',
      'manager/system/update-check',
      { enabled: false },
    ],
    [
      'setSource',
      (a) => a.setSource('https://a.example'),
      'PUT',
      'manager/system/source',
      { source_url: 'https://a.example' },
    ],
  ]);

  it('lists the database copies', async () => {
    TestBed.configureTestingModule({ providers: [provideTestApp()] });
    const api = TestBed.inject(SystemApiService);
    const result = api.backups();
    TestBed.inject(HttpTestingController)
      .expectOne('api/manager/system/backups')
      .flush({ data: [{ name: 'b.gz' }] });
    expect(await result).toEqual([{ name: 'b.gz' }]);
  });

  it("downloads a copy as a file, with the manager's password in the body", async () => {
    TestBed.configureTestingModule({ providers: [provideTestApp()] });
    const result = TestBed.inject(SystemApiService).downloadBackup('b.gz', 'secret');
    const call = TestBed.inject(HttpTestingController).expectOne(
      'api/manager/system/backups/b.gz/download',
    );
    expect(call.request.method).toBe('POST');
    expect(call.request.body).toEqual({ current_password: 'secret' });
    expect(call.request.responseType).toBe('blob');
    call.flush(new Blob(['data']));
    expect(await (await result).text()).toBe('data');
  });
});
