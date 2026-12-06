/**
 * Where a visitor came from, so Kit records it with their signup.
 *
 * Kit's create-subscriber call takes no source at all. Only the add-to-form
 * call does, as a single `referrer` URL, and Kit reads utm_source, utm_medium,
 * utm_campaign, utm_content and utm_term out of that URL's query string
 * (developers.kit.com, "Add subscriber to form"). So:
 *
 *   1. `attributionInitScript` runs in <head> on every page load and keeps the
 *      outside site the visitor arrived from, plus any UTM tags, in
 *      sessionStorage for the visit.
 *   2. `readAttribution()` reads it back when the visitor signs up.
 *   3. `kitReferrer()` turns it into the one URL lib/kit.ts gives Kit.
 */

export const ATTRIBUTION_KEY = "ppkm-attribution";

const UTM_KEYS = ["source", "medium", "campaign", "content", "term"] as const;

export type Attribution = {
  /** The other site the visitor arrived from (document.referrer). */
  referrer?: string;
  /** UTM tags on the URL they arrived at, without the `utm_` prefix. */
  utm?: Partial<Record<(typeof UTM_KEYS)[number], string>>;
  /** The page they arrived at, without its query string. */
  landing?: string;
};

/**
 * The first page load of a visit wins. A later page load replaces it only
 * when its URL carries different UTM tags, because a newly tagged link is a
 * new arrival. Clicking around the site, or reloading the page they landed
 * on, never overwrites where the visitor came from.
 */
export const attributionInitScript = `(function(){try{var K='${ATTRIBUTION_KEY}',q=new URLSearchParams(location.search),utm={},tagged=false;${JSON.stringify(UTM_KEYS)}.forEach(function(k){var v=(q.get('utm_'+k)||'').trim();if(v){utm[k]=v.slice(0,200);tagged=true;}});var had=sessionStorage.getItem(K);if(had){if(!tagged)return;try{if(JSON.stringify(JSON.parse(had).utm||{})===JSON.stringify(utm))return;}catch(e){}}var ref='';try{var r=document.referrer;if(r&&new URL(r).host!==location.host)ref=r.slice(0,1000);}catch(e){}var a={landing:location.origin+location.pathname};if(ref)a.referrer=ref;if(tagged)a.utm=utm;sessionStorage.setItem(K,JSON.stringify(a));}catch(e){}})();`;

/** Browser only: what the script above kept for this visit. */
export function readAttribution(): Attribution | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const raw = window.sessionStorage.getItem(ATTRIBUTION_KEY);
    return raw ? (JSON.parse(raw) as Attribution) : undefined;
  } catch {
    return undefined;
  }
}

const toUrl = (value: unknown): URL | null => {
  if (typeof value !== "string" || !value.trim() || value.length > 2000) {
    return null;
  }
  try {
    return new URL(value.trim());
  } catch {
    return null;
  }
};

/** Schemes a browser reports for another site or (on Android) another app. */
const OUTSIDE_SCHEMES = new Set(["http:", "https:", "android-app:"]);

/**
 * The `referrer` to send Kit for this signup:
 *
 * - arrived from another site: that site's URL
 * - arrived on a link with UTM tags: the same, with the tags in its query
 *   string; with no outside site, the page they arrived at plus the tags
 * - neither: undefined, and the caller passes the page URL instead
 *
 * `raw` comes from the browser, so every part is checked. `pageUrl` is the
 * page the form was on (the request's Referer header).
 */
export function kitReferrer(
  raw: unknown,
  pageUrl?: string | null,
): string | undefined {
  const given =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const page = toUrl(pageUrl);

  const tags: [string, string][] = [];
  const rawUtm =
    given.utm && typeof given.utm === "object"
      ? (given.utm as Record<string, unknown>)
      : {};
  for (const key of UTM_KEYS) {
    const value = rawUtm[key];
    if (typeof value === "string" && value.trim()) {
      tags.push([`utm_${key}`, value.trim().slice(0, 200)]);
    }
  }

  const from = toUrl(given.referrer);
  const outside =
    from &&
    OUTSIDE_SCHEMES.has(from.protocol) &&
    (!page || from.host !== page.host)
      ? from
      : null;
  if (!outside && !tags.length) return undefined;

  const landing = toUrl(given.landing);
  const landedHere =
    landing &&
    /^https?:$/.test(landing.protocol) &&
    (!page || landing.host === page.host)
      ? landing
      : null;

  const base = outside ?? landedHere ?? page;
  if (!base) return undefined;
  base.username = "";
  base.password = "";
  base.hash = "";
  if (!outside) base.search = "";
  for (const [key, value] of tags) base.searchParams.set(key, value);
  return base.toString();
}
