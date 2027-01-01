import { defineConfig } from 'orval';

/**
 * The web app's API client, written from api/openapi.json: a resource for each
 * read, a service method for each change, and the types of what they carry.
 * Never edited by hand: `pnpm api:spec` writes it again.
 */
export default defineConfig({
  api: {
    input: '../api/openapi.json',
    output: {
      target: 'libs/api/api.ts',
      client: 'angular',
      mode: 'tags-split',
      // Relative, so an install in a subfolder still finds its API (<base href>).
      baseUrl: 'api',
      clean: true,
      override: {
        enumGenerationType: 'union',
        angular: { retrievalClient: 'both', provideIn: 'root' },
      },
    },
  },
});
