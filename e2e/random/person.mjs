/** Someone signed in to the school: what their browser would send, without the browser. */
export class Person {
  constructor(url, email) {
    this.url = url;
    this.email = email;
    this.cookies = {};
  }

  async ask(method, path, body) {
    const headers = {
      accept: 'application/json',
      origin: this.url,
      referer: `${this.url}/`,
      cookie: Object.entries(this.cookies)
        .map(([name, value]) => `${name}=${value}`)
        .join('; '),
    };
    const token = this.cookies['XSRF-TOKEN'];
    if (token) headers['x-xsrf-token'] = decodeURIComponent(token);
    if (body !== undefined) headers['content-type'] = 'application/json';
    const response = await fetch(`${this.url}/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      redirect: 'manual',
      signal: AbortSignal.timeout(60_000),
    });
    for (const cookie of response.headers.getSetCookie()) {
      const [, name, value] = /^([^=]+)=([^;]*)/.exec(cookie);
      this.cookies[name] = value;
    }
    const text = await response.text();
    let answer = null;
    try {
      answer = JSON.parse(text);
    } catch {
      // Not every answer is JSON: a 204 has none.
    }
    return { status: response.status, answer, text, method, path, body, email: this.email };
  }

  async signIn() {
    this.cookies = {};
    await this.ask('GET', '/session');
    const { status, text } = await this.ask('POST', '/auth/login', {
      email: this.email,
      password: 'password',
    });
    if (status >= 300) throw new Error(`${this.email} can't sign in: ${status} ${text}`);
    await this.ask('GET', '/session');
    return this;
  }

  async signedIn() {
    return Boolean((await this.ask('GET', '/session')).answer?.user);
  }
}
