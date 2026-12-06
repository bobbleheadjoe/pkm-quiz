import type { APIRoute } from 'astro';
import { jsonResponse, kitErrorResponse, kitPost, readJsonBody } from '../../lib/kit-server';
import { KIT_RESULTS_TAG_ID, parseTag } from '../../lib/signup';

export const prerender = false;

/** The results screen's "email me my results" button (lib/kit.ts `tagSubscriber`). */
export const POST: APIRoute = async ({ request }) => {
  const body = await readJsonBody(request);
  if (!body) return jsonResponse({ error: 'Invalid request.' }, 400);

  const tag = parseTag(body);
  if (!tag.ok) return jsonResponse({ error: tag.error }, 400);

  const tagged = await kitPost(`/tags/${KIT_RESULTS_TAG_ID}/subscribers`, {
    email_address: tag.value.email,
  });
  if (!tagged.ok) return kitErrorResponse('tag subscriber', tagged);

  return jsonResponse({ ok: true });
};
