import type { APIRoute } from 'astro';
import { jsonResponse, kitErrorResponse, kitPost, readJsonBody } from '../../lib/kit-server';
import { KIT_FORM_ID, parseSignup, signupReferrer } from '../../lib/signup';

export const prerender = false;

/**
 * The email gate's signup (lib/kit.ts `subscribeToKit`):
 *   1. create or update the Kit subscriber with their pkm_* scores
 *   2. add them to the quiz's form, with where they came from as `referrer`
 */
export const POST: APIRoute = async ({ request }) => {
  const body = await readJsonBody(request);
  if (!body) return jsonResponse({ error: 'Invalid request.' }, 400);

  const signup = parseSignup(body);
  if (!signup.ok) return jsonResponse({ error: signup.error }, 400);
  const { email, firstName, fields } = signup.value;

  const created = await kitPost('/subscribers', {
    email_address: email,
    first_name: firstName,
    state: 'active',
    fields,
  });
  if (!created.ok) return kitErrorResponse('create subscriber', created);

  // The form call is the only one where Kit records a source: the site the
  // visitor arrived from (with any UTM tags), else the quiz page. As before
  // the move to the server, a failed form call doesn't stop the visitor
  // seeing their results; it is logged instead.
  const referrer = signupReferrer(body.attribution, request.headers.get('referer'), request.url);
  const added = await kitPost(`/forms/${KIT_FORM_ID}/subscribers`, {
    email_address: email,
    referrer,
  });
  if (!added.ok) {
    console.error(`[kit] add to form ${KIT_FORM_ID} failed (${added.status}): ${added.message}`);
  }

  return jsonResponse({ ok: true });
};
