/** What the checks of the web app's types against the API's description are written with. */
import type { paths } from './openapi';

/** The JSON body of a successful answer. */
export type Ok<P extends keyof paths, M extends keyof paths[P]> = paths[P][M] extends {
  responses: infer R;
}
  ? R extends { 200: { content: { 'application/json': infer B } } }
    ? B
    : R extends { 201: { content: { 'application/json': infer B } } }
      ? B
      : never
  : never;

/** What a method of a service promises. */
type Answer<S, K extends keyof S> = S[K] extends (...args: never[]) => Promise<infer R> ? R : never;

/** Those of all its methods, but for the ones that expect nothing back. */
type Answers<S> = {
  [
    K in keyof S as [Answer<S, K>] extends [void] ? never : object extends Answer<S, K> ? never : K
  ]: Answer<S, K>;
};

/** Compiles only when the API sends, for each method, what the service says it gets. */
export type Checked<S, Api extends Answers<S>> = Api;

/** Compiles only when the API's type can be used where the app's is expected. */
export type Fits<Api extends App, App> = [Api, App];
