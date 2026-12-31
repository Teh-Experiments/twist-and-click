import { Component, input, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { notFoundError } from '../../testing/auth.fixtures';
import { mockNotify, provideTestApp, settle } from '../../testing/providers';
import { SchoolClockService } from '../core/school-clock.service';
import { Loader, loader } from './loader.utils';

/** A request answered by hand, in any order. */
interface Request {
  week: number;
  answer: (value: string) => void;
  fail: (err?: unknown) => void;
}

let requests: Request[] = [];
const load = (week: number) =>
  new Promise<string>((resolve, reject) =>
    requests.push({ week, answer: resolve, fail: (err = new Error('x')) => reject(err) }),
  );

@Component({ template: '' })
class WeekPage {
  readonly week = input(1);
  readonly data: Loader<string> = loader(() => this.week(), load);
}

@Component({ template: '' })
class KeepingPage {
  readonly week = input(1);
  readonly data: Loader<string> = loader(() => this.week(), load, { keep: true });
}

@Component({ template: '' })
class ReturningPage {
  readonly week = input(1);
  readonly data: Loader<string> = loader(() => this.week(), load, { whenBack: true });
}

@Component({ template: '' })
class OncePage {
  readonly week = input(1);
  readonly data: Loader<string> = loader(() => load(this.week()));
}

@Component({ template: '' })
class ToldPage {
  readonly week = input(1);
  readonly version = signal(0);
  readonly data: Loader<string> = loader(() => this.week(), load, { again: this.version });
}

describe('loader', () => {
  function render(
    page:
      | typeof WeekPage
      | typeof KeepingPage
      | typeof ReturningPage
      | typeof OncePage
      | typeof ToldPage = WeekPage,
  ) {
    requests = [];
    const notify = mockNotify();
    TestBed.configureTestingModule({ providers: [provideTestApp(), notify.provider] });
    const fixture = TestBed.createComponent(page);
    fixture.detectChanges();
    const go = (week: number) => {
      fixture.componentRef.setInput('week', week);
      fixture.detectChanges();
    };
    return { fixture, go, data: fixture.componentInstance.data, notify: notify.mock };
  }

  it('loads at once, and again when what it depends on changes', async () => {
    const { fixture, go, data } = render();
    expect([data.loading(), data.value(), data.failed()]).toEqual([true, undefined, false]);
    requests[0].answer('one');
    await settle(fixture);
    expect([data.loading(), data.value()]).toEqual([false, 'one']);
    go(2);
    expect(requests.map((r) => r.week)).toEqual([1, 2]);
    // Week 1 is not shown as if it were week 2.
    expect([data.loading(), data.value()]).toEqual([true, undefined]);
  });

  it('drops an answer, or a failure, that comes after the next request', async () => {
    const { fixture, go, data } = render();
    go(2);
    go(3);
    requests[2].answer('three');
    await settle(fixture);
    requests[0].answer('one');
    requests[1].fail();
    await settle(fixture);
    expect([data.loading(), data.value(), data.failed()]).toEqual([false, 'three', false]);
  });

  it('is still loading when only an older answer has come', async () => {
    const { fixture, go, data } = render();
    go(2);
    requests[0].answer('one');
    await settle(fixture);
    expect([data.loading(), data.value()]).toEqual([true, undefined]);
  });

  it('says that it failed, and tries again', async () => {
    const { fixture, data, notify } = render();
    requests[0].fail();
    await settle(fixture);
    expect([data.loading(), data.failed()]).toEqual([false, true]);
    expect(notify.error).not.toHaveBeenCalled();
    data.reload();
    expect([data.loading(), data.failed()]).toEqual([true, false]);
    requests[1].answer('one');
    await settle(fixture);
    expect(data.value()).toBe('one');
  });

  it('keeps what is on screen when loading the same again, even if that fails', async () => {
    const { fixture, data, notify } = render();
    requests[0].answer('one');
    await settle(fixture);
    data.reload();
    expect([data.loading(), data.value()]).toEqual([true, 'one']);
    requests[1].fail();
    await settle(fixture);
    expect([data.value(), data.failed()]).toEqual(['one', false]);
    expect(notify.error).toHaveBeenCalled();
  });

  it('does not keep the old answer when a change of theirs asks for the new one and that fails', async () => {
    const { fixture, go, data, notify } = render(KeepingPage);
    requests[0].answer('one');
    await settle(fixture);
    go(2);
    data.reload();
    requests[2].fail();
    await settle(fixture);
    expect([data.value(), data.failed()]).toEqual([undefined, true]);
    expect(notify.error).not.toHaveBeenCalled();
  });

  it('takes off the screen what is not there any more, or not theirs to see', async () => {
    const { fixture, data } = render();
    requests[0].answer('one');
    await settle(fixture);
    data.reload();
    requests[1].fail(notFoundError);
    await settle(fixture);
    expect([data.value(), data.failed(), data.error()]).toEqual([undefined, true, notFoundError]);
  });

  it('can keep the old answer until the new one, but not when that fails', async () => {
    const { fixture, go, data } = render(KeepingPage);
    requests[0].answer('one');
    await settle(fixture);
    go(2);
    expect([data.loading(), data.value()]).toEqual([true, 'one']);
    requests[1].fail();
    await settle(fixture);
    expect([data.value(), data.failed()]).toEqual([undefined, true]);
  });

  it('asks again when they come back to the app, and says nothing if that fails', async () => {
    const { fixture, data, notify } = render(ReturningPage);
    const clock = TestBed.inject(SchoolClockService);
    const comeBack = () => {
      clock.cameBack();
      fixture.detectChanges();
    };
    // Still loading: one request is enough.
    comeBack();
    expect(requests.length).toBe(1);
    requests[0].answer('one');
    await settle(fixture);
    comeBack();
    expect([requests.length, data.value()]).toEqual([2, 'one']);
    requests[1].fail();
    await settle(fixture);
    expect([data.value(), data.failed()]).toEqual(['one', false]);
    expect(notify.error).not.toHaveBeenCalled();
    comeBack();
    requests[2].answer('two');
    await settle(fixture);
    expect(data.value()).toBe('two');
  });

  it('asks again when told, keeping what is on screen', async () => {
    const { fixture, data } = render(ToldPage);
    requests[0].answer('one');
    await settle(fixture);
    expect(requests.length).toBe(1);
    (fixture.componentInstance as ToldPage).version.set(1);
    fixture.detectChanges();
    expect([requests.length, data.value()]).toEqual([2, 'one']);
  });

  it('forgets a request when the page is left', async () => {
    const { fixture, data } = render();
    fixture.destroy();
    requests[0].answer('one');
    await new Promise((r) => setTimeout(r));
    expect(data.value()).toBeUndefined();
  });

  it('loads only once when not told what it depends on', async () => {
    const { fixture, go, data } = render(OncePage);
    requests[0].answer('one');
    await settle(fixture);
    go(2);
    expect([requests.length, data.value()]).toEqual([1, 'one']);
  });
});
