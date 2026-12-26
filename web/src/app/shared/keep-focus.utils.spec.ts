import { keepFocus } from './keep-focus.utils';

describe('keepFocus', () => {
  let page: HTMLElement;

  beforeEach(() => {
    page = document.createElement('main');
    page.innerHTML = `
      <section><button id="other">Other</button></section>
      <section id="row"><p><button id="go">Go</button></p></section>`;
    document.body.append(page);
    el('go').focus();
  });
  afterEach(() => page.remove());

  const el = (id: string) => document.getElementById(id) as HTMLButtonElement;
  const focused = (id: string) =>
    vi.waitFor(() => expect(document.activeElement).toBe(el(id)), { timeout: 1000 });
  const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

  it('goes back to a button that waited, once it can be pressed again', async () => {
    const answer = await keepFocus(async () => {
      el('go').blur();
      el('go').disabled = true;
      return 7;
    });
    expect(answer).toBe(7);
    await wait(60);
    expect(document.activeElement).toBe(document.body);
    el('go').disabled = false;
    await focused('go');
  });

  it('goes to what took the place of the button', async () => {
    await keepFocus(async () => {
      document.querySelector('#row')!.innerHTML = '<button id="back">Take it back</button>';
    }, true);
    await focused('back');
  });

  it('leaves alone a button that is gone, unless asked to look near it', async () => {
    await keepFocus(async () => {
      document.querySelector('#row')!.innerHTML = '<button id="back">Take it back</button>';
    });
    await wait(80);
    expect(document.activeElement).toBe(document.body);
  });

  it('does not take the keyboard from where it went, also when the work fails', async () => {
    const down = new Error('down');
    await expect(
      keepFocus(() => {
        el('other').focus();
        return Promise.reject(down);
      }),
    ).rejects.toBe(down);
    await wait(60);
    expect(document.activeElement).toBe(el('other'));
  });
});
