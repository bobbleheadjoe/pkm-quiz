// @ts-check
import { defineConfig, envField } from 'astro/config';
import react from '@astrojs/react';
import vercel from '@astrojs/vercel';

export default defineConfig({
  site: 'https://quiz.practicalpkm.com',
  integrations: [react()],
  // Pages stay static. Only the routes in src/pages/api (prerender = false)
  // run on the server, so the Kit key never reaches the browser.
  output: 'static',
  adapter: vercel(),
  env: {
    schema: {
      // Kit v4 API key. A server secret: read from the environment when a
      // request comes in, never built into any bundle.
      KIT_API_SECRET: envField.string({ context: 'server', access: 'secret', optional: true }),
    },
  },
});
