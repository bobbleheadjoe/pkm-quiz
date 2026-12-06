import { readAttribution } from './attribution';

/**
 * Browser side of the Kit signup. The Kit calls themselves run on the server
 * (src/pages/api/subscribe.ts and tag.ts), which holds the API key; this file
 * only posts the visitor's answers there.
 */

interface SubscribeParams {
  email: string;
  firstName: string;
  fields: Record<string, string>;
  formId?: number;
}

async function post(path: string, body: Record<string, unknown>, failure: string): Promise<void> {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorBody = await response.json().catch(() => null);
    throw new Error(errorBody?.error || `${failure} (${response.status})`);
  }
}

export async function tagSubscriber(email: string, tagId: number): Promise<void> {
  await post('/api/tag', { email, tagId }, 'Tagging failed');
}

export async function subscribeToKit({ email, firstName, fields, formId }: SubscribeParams): Promise<void> {
  // Where the visitor came from (lib/attribution.ts). The server turns it
  // into the referrer Kit records on the form, else uses this page.
  await post(
    '/api/subscribe',
    { email, firstName, fields, formId, attribution: readAttribution() },
    'Subscription failed',
  );
}
