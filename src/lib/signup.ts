/**
 * What the Kit routes in src/pages/api accept from the browser.
 *
 * The browser sends the signup, and these checks decide what of it reaches
 * Kit, so the routes can only write this quiz's own data: one form, one tag,
 * and the quiz's own fields (pkm and pkm_*), each in the shape the quiz
 * produces. Nothing here touches the Kit key, so it is safe to import anywhere.
 */
import { categories } from '../config/questions';
import { kitReferrer } from './attribution';

/** The quiz's Kit form. Every signup is added to it. */
export const KIT_FORM_ID = 9024182;
/** The "email me my results" tag on the results screen. */
export const KIT_RESULTS_TAG_ID = 18828631;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Scores sent as whole percentages: the overall `pkm` and one per category. */
const PERCENT_FIELDS = new Set(['pkm', ...categories.map((c) => c.kitFieldName)]);
const AREAS = new Set(categories.map((c) => c.label));
const CHART_PREFIX = 'https://quickchart.io/chart?';
const MAX_CHART_URL = 8000;

export type Signup = {
  email: string;
  firstName: string;
  fields: Record<string, string>;
};

type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

function parseEmail(raw: unknown): string | null {
  const email = typeof raw === 'string' ? raw.trim() : '';
  return email.length <= 254 && EMAIL.test(email) ? email : null;
}

function fieldError(key: string, value: unknown): string | null {
  if (typeof value !== 'string') return `Field ${key} must be text.`;
  if (PERCENT_FIELDS.has(key)) {
    return /^\d{1,3}$/.test(value) && Number(value) <= 100
      ? null
      : `Field ${key} must be a whole number from 0 to 100.`;
  }
  if (key === 'pkm_area') {
    return AREAS.has(value) ? null : 'Field pkm_area must be a quiz category.';
  }
  if (key === 'pkm_chart_url') {
    return value.startsWith(CHART_PREFIX) && value.length <= MAX_CHART_URL
      ? null
      : 'Field pkm_chart_url must be a QuickChart link.';
  }
  return `Unknown field ${key}.`;
}

/** The signup the email gate sends (lib/kit.ts `subscribeToKit`). */
export function parseSignup(body: Record<string, unknown>): Parsed<Signup> {
  const email = parseEmail(body.email);
  if (!email) return { ok: false, error: 'Please enter a valid email address.' };

  const firstName =
    typeof body.firstName === 'string'
      ? body.firstName.replace(/[\u0000-\u001f\u007f]/g, '').trim()
      : '';
  if (!firstName || firstName.length > 80) {
    return { ok: false, error: 'Please enter your first name.' };
  }

  if (body.formId !== undefined && body.formId !== KIT_FORM_ID) {
    return { ok: false, error: 'Unknown form.' };
  }

  const raw = body.fields;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Missing quiz scores.' };
  }
  const fields: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw)) {
    const error = fieldError(key, value);
    if (error) return { ok: false, error };
    fields[key] = value as string;
  }

  return { ok: true, value: { email, firstName, fields } };
}

/** The results-screen tag request (lib/kit.ts `tagSubscriber`). */
export function parseTag(body: Record<string, unknown>): Parsed<{ email: string }> {
  const email = parseEmail(body.email);
  if (!email) return { ok: false, error: 'Please enter a valid email address.' };
  if (body.tagId !== undefined && body.tagId !== KIT_RESULTS_TAG_ID) {
    return { ok: false, error: 'Unknown tag.' };
  }
  return { ok: true, value: { email } };
}

/** The page the form was on (the request's Referer), without its query. */
function pageFromReferer(referer: string | null): string | null {
  if (!referer) return null;
  try {
    const url = new URL(referer);
    if (!/^https?:$/.test(url.protocol)) return null;
    url.username = '';
    url.password = '';
    url.search = '';
    url.hash = '';
    const page = url.toString();
    return page.length <= 2000 ? page : null;
  } catch {
    return null;
  }
}

/**
 * The `referrer` Kit records for this signup: the site the visitor arrived
 * from with any UTM tags (lib/attribution.ts), else the page the form was on,
 * else this site's home page.
 */
export function signupReferrer(
  attribution: unknown,
  referer: string | null,
  requestUrl: string,
): string {
  const page = pageFromReferer(referer) ?? new URL('/', requestUrl).toString();
  return kitReferrer(attribution, page) ?? page;
}
