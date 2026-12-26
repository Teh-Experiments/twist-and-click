/** The login page's own address, with whatever it carries: no place to return to after logging in. */
export function isLoginPage(url: string): boolean {
  return /^\/login(?![\w-])/.test(url);
}
