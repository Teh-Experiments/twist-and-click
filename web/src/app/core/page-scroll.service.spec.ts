import { Location, ViewportScroller } from '@angular/common';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { PageScrollService } from './page-scroll.service';

@Component({ template: '' })
class PageComponent {}

describe('PageScrollService', () => {
  it('puts the keyboard on the page that opens, unless it is already in one of its fields', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'a', component: PageComponent },
          { path: 'b', component: PageComponent },
        ]),
        { provide: ViewportScroller, useValue: { scrollToPosition: vi.fn() } },
      ],
    });
    const page = document.createElement('div');
    page.innerHTML = '<a href="#">menu</a><main id="main" tabindex="-1"><input /></main>';
    document.body.append(page);
    const [link, main, field] = ['a', 'main', 'input'].map((s) =>
      page.querySelector<HTMLElement>(s)!,
    );
    TestBed.inject(PageScrollService).start();
    const router = TestBed.inject(Router);
    router.initialNavigation();

    await router.navigateByUrl('/a');
    expect(document.activeElement).not.toBe(main);
    link.focus();
    await router.navigateByUrl('/b');
    expect(document.activeElement).toBe(main);
    link.focus();
    await router.navigateByUrl('/b?tab=2');
    expect(document.activeElement).toBe(link);
    TestBed.inject(Location).back();
    TestBed.inject(Location).back();
    await vi.waitFor(() => expect(document.activeElement).toBe(main));
    field.focus();
    await router.navigateByUrl('/b');
    expect(document.activeElement).toBe(field);
    page.remove();
  });

  it('goes to the top of a new page, not on a filter change or going back', async () => {
    const scrollToPosition = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'a', component: PageComponent },
          { path: 'b', component: PageComponent },
        ]),
        { provide: ViewportScroller, useValue: { scrollToPosition } },
      ],
    });
    TestBed.inject(PageScrollService).start();
    const router = TestBed.inject(Router);
    router.initialNavigation();

    await router.navigateByUrl('/a');
    expect(scrollToPosition).not.toHaveBeenCalled();
    await router.navigateByUrl('/b#part');
    expect(scrollToPosition).toHaveBeenCalledTimes(1);
    expect(scrollToPosition).toHaveBeenLastCalledWith([0, 0]);
    await router.navigateByUrl('/b?tab=2');
    expect(scrollToPosition).toHaveBeenCalledTimes(1);

    TestBed.inject(Location).back();
    TestBed.inject(Location).back();
    await vi.waitFor(() => expect(router.url).toBe('/a'));
    expect(scrollToPosition).toHaveBeenCalledTimes(1);

    // From a sheet: when it has closed, as closing it puts the old height back.
    document.documentElement.classList.add('cdk-global-scrollblock');
    await router.navigateByUrl('/b');
    expect(scrollToPosition).toHaveBeenCalledTimes(1);
    document.documentElement.classList.remove('cdk-global-scrollblock');
    await vi.waitFor(() => expect(scrollToPosition).toHaveBeenCalledTimes(2));
  });
});
