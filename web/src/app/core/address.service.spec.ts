import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AddressService } from './address.service';

@Component({ template: '' })
class Page {}

describe('AddressService', () => {
  async function at(url: string) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'list', component: Page },
          { path: 'other', component: Page },
        ]),
      ],
    });
    const router = TestBed.inject(Router);
    await router.navigateByUrl(url);
    return { router, address: TestBed.inject(AddressService) };
  }

  it('changes what it is given, leaves the rest, and takes out what is null', async () => {
    const { router, address } = await at('/list?term=7&tab=stats');
    address.write({ term: 8, tab: null, sort: 'name' });
    await vi.waitFor(() => expect(router.url).toBe('/list?term=8&sort=name'));
  });

  it('keeps both of two writes in a row', async () => {
    const { router, address } = await at('/list');
    address.write({ term: 8 });
    address.write({ sort: 'name' });
    await vi.waitFor(() => expect(router.url).toBe('/list?term=8&sort=name'));
  });

  it('does not carry what one page was writing over to the next', async () => {
    const { router, address } = await at('/list');
    address.write({ term: 8 });
    await router.navigateByUrl('/other');
    address.write({ sort: 'name' });
    await vi.waitFor(() => expect(router.url).toBe('/other?sort=name'));
  });
});
