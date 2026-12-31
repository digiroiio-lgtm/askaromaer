"use client";
import { toInternal, isLocale, type Locale } from "@/i18n/config";

/** GA4 event helper. No-op unless GA is configured AND the visitor accepted analytics cookies (declined = no data at all). */
export const GA_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
export const GA_DEBUG = process.env.NEXT_PUBLIC_GA_DEBUG === "true";

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

/** Event dictionary: keep in sync with docs/analytics.md */
export const EVENTS = [
  "page_view", "cta_click", "generate_lead", "begin_checkout", "purchase", "sign_up", "login", "search",
  "view_item", "select_item", "answer_posted", "form_start", "form_error", "read_depth", "faq_open",
  "language_switch", "outbound_click", "not_found",
] as const;
export type EventName = (typeof EVENTS)[number];

/** Placeholder lead values (EUR) so GA4 can rank lead sources; adjust in GA4 or here once real values are known. */
const LEAD_VALUE: Record<string, number> = { question: 5, roamer_application: 20, roamer_application_started: 2, guide_request: 3 };

let allowed = false;
export const setTrackingAllowed = (v: boolean) => { allowed = v; };
export const isTrackingAllowed = () => allowed;

export type PageContext = { page_type: string; city?: string; category?: string; content_language?: string };

/** Derives page_type / city / category from the URL path (works for any locale). */
export function pageContext(pathname: string): PageContext {
  const raw = pathname.split("/").filter(Boolean);
  const loc = isLocale(raw[0]) ? (raw[0] as Locale) : undefined;
  const s = loc ? toInternal(loc, raw.slice(1)) : raw;
  const ctx: PageContext = { page_type: "other", content_language: loc };
  const [a, b, c] = s;
  if (!a) ctx.page_type = "home";
  else if (a === "cities") { ctx.page_type = !b ? "directory" : !c ? "city" : "city_category"; ctx.city = b; ctx.category = c; }
  else if (a === "categories") { ctx.page_type = b ? "category" : "directory"; ctx.category = b; }
  else if (a === "questions") ctx.page_type = !b ? "directory" : b === "ask" ? "ask" : "question";
  else if (a === "guides") ctx.page_type = b ? "guide" : "directory";
  else if (a === "roamers") { ctx.page_type = "directory"; ctx.city = b; }
  else if (a === "roamer") ctx.page_type = "roamer";
  else if (a === "blog") ctx.page_type = b ? "blog" : "directory";
  else if (a === "become-a-roamer") ctx.page_type = "become";
  else if (["account", "roamer-dashboard", "admin", "login", "register"].includes(a)) ctx.page_type = "account";
  return ctx;
}

export function track(name: EventName | (string & {}), params: Record<string, string | number | undefined> = {}) {
  if (!GA_ID || typeof window === "undefined" || !window.gtag || !allowed) return;
  if (GA_DEBUG && !(EVENTS as readonly string[]).includes(name)) console.warn(`[track] unknown event "${name}" (add it to EVENTS and docs/analytics.md)`);
  const out: Record<string, string | number | undefined> = { ...pageContext(window.location.pathname), ...params };
  if (name === "generate_lead" && out.value === undefined && typeof out.lead_type === "string" && LEAD_VALUE[out.lead_type] !== undefined) {
    out.value = LEAD_VALUE[out.lead_type];
    out.currency = "EUR";
  }
  if (GA_DEBUG) console.info("[track]", name, out);
  window.gtag("event", name, out);
}
