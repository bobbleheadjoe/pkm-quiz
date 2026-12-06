/**
 * Server-only Kit helpers for the routes in src/pages/api.
 *
 * The Kit v4 API key comes from the KIT_API_SECRET environment variable,
 * declared as an astro:env secret in astro.config.mjs: Astro reads it when a
 * request comes in and never writes it into a bundle. Astro refuses to build
 * if browser code imports this file.
 */
import { KIT_API_SECRET } from 'astro:env/server';

const KIT_API_BASE = 'https://api.kit.com/v4';

export type KitResult =
  | { ok: true; json: any }
  | { ok: false; status: number; message: string };

export async function kitPost(path: string, body: Record<string, unknown>): Promise<KitResult> {
  if (!KIT_API_SECRET) {
    return { ok: false, status: 500, message: 'KIT_API_SECRET is not set' };
  }
  let response: Response;
  try {
    response = await fetch(`${KIT_API_BASE}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'X-Kit-Api-Key': KIT_API_SECRET,
      },
      body: JSON.stringify(body),
    });
  } catch (err) {
    return { ok: false, status: 0, message: err instanceof Error ? err.message : 'Network error' };
  }
  const json = await response.json().catch(() => null);
  if (response.ok) return { ok: true, json };
  const message = json?.errors?.[0]?.message || json?.message || `Kit returned ${response.status}`;
  return { ok: false, status: response.status, message: String(message) };
}

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

/**
 * The request's JSON object, or null. Only `application/json` is accepted,
 * so another site's page can't post here without a CORS preflight, which
 * these routes don't answer.
 */
export async function readJsonBody(request: Request): Promise<Record<string, unknown> | null> {
  const type = request.headers.get('content-type') ?? '';
  if (!type.toLowerCase().startsWith('application/json')) return null;
  try {
    const body = await request.json();
    return body && typeof body === 'object' && !Array.isArray(body) ? body : null;
  } catch {
    return null;
  }
}

/**
 * Logs a failed Kit call and turns it into what the visitor sees. Kit's own
 * message is passed on when it is about their input (as it was before the
 * calls moved here); anything else gets a generic retry message.
 */
export function kitErrorResponse(step: string, result: { status: number; message: string }): Response {
  console.error(`[kit] ${step} failed (${result.status}): ${result.message}`);
  if (result.status === 400 || result.status === 422) {
    return jsonResponse({ error: result.message }, 400);
  }
  return jsonResponse({ error: 'Something went wrong. Please try again.' }, 502);
}
