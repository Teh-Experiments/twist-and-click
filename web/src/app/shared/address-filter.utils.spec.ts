import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { ID, SWITCH, addressFilter, oneOf } from './address-filter.utils';

@Component({ template: '' })
class ListPage {
  readonly only = addressFilter('only', SWITCH);
  readonly style = addressFilter('style', ID);
  readonly period = addressFilter('period', oneOf(['term', 'year'], 'term'));
}

describe('addressFilter', () => {
  async function at(url: string) {
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: 'list', component: ListPage }])],
    });
    const harness = await RouterTestingHarness.create();
    const page = await harness.navigateByUrl(url, ListPage);
    const router = TestBed.inject(Router);
    const shows = () => [page.only(), page.style(), page.period()];
    return { harness, page, router, shows };
  }

  it('starts with what the address says', async () => {
    const { shows } = await at('/list?only=1&style=3&period=year');
    expect(shows()).toEqual([true, 3, 'year']);
  });

  it('starts as usual without any, or with something nobody offers, which stays there', async () => {
    const { harness, router, shows } = await at('/list?style=x&period=century');
    expect(shows()).toEqual([false, null, 'term']);
    harness.detectChanges();
    await harness.fixture.whenStable();
    expect(router.url).toBe('/list?style=x&period=century');
  });

  it('writes what is chosen, and takes it out when it is as usual again', async () => {
    const { harness, page, router } = await at('/list?q=eva');
    page.only.set(true);
    page.style.set(3);
    page.period.set('year');
    harness.detectChanges();
    await vi.waitFor(() => expect(router.url).toBe('/list?q=eva&only=1&style=3&period=year'));
    page.only.set(false);
    page.period.set('term');
    harness.detectChanges();
    await vi.waitFor(() => expect(router.url).toBe('/list?q=eva&style=3'));
  });

  it('follows the address when a link on the page changes it', async () => {
    const { page, router } = await at('/list?period=year');
    await router.navigateByUrl('/list');
    expect(page.period()).toBe('term');
  });
});
