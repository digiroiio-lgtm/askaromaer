"use client";
import { useEffect, useState } from "react";
import Script from "next/script";
import { usePathname, useSearchParams } from "next/navigation";
import { GA_ID, GA_DEBUG, pageContext, track, setTrackingAllowed, isTrackingAllowed } from "@/lib/track";
import type { Dictionary } from "@/i18n/dictionaries/tr";

const KEY = "ar_consent";
type Choice = "granted" | "denied" | null;

function readChoice(): Choice {
  try {
    const v = localStorage.getItem(KEY);
    return v === "granted" || v === "denied" ? v : null;
  } catch {
    return null;
  }
}
function saveChoice(v: Exclude<Choice, null>) {
  try {
    localStorage.setItem(KEY, v);
  } catch {
    /* storage unavailable: choice lasts for this page view only */
  }
}

/** GA4 (Consent Mode v2) + cookie banner. Renders nothing when NEXT_PUBLIC_GA_MEASUREMENT_ID is not set. */
export function Analytics({ t, userType, uiLocale }: { t: Dictionary["consent"]; userType: string; uiLocale: string }) {
  const [choice, setChoice] = useState<Choice>(null);
  const [ready, setReady] = useState(false);
  const [reopen, setReopen] = useState(false);
  const pathname = usePathname();
  const search = useSearchParams().toString();

  useEffect(() => {
    setChoice(readChoice());
    setReady(true);
    const open = () => setReopen(true);
    window.addEventListener("ar-consent-open", open);
    return () => window.removeEventListener("ar-consent-open", open);
  }, []);

  // consent state -> gtag
  useEffect(() => {
    if (!GA_ID || !ready || !window.gtag) return;
    window.gtag("consent", "update", { analytics_storage: choice === "granted" ? "granted" : "denied" });
    setTrackingAllowed(choice === "granted");
    if (choice === "granted") window.gtag("set", "user_properties", { user_type: userType, ui_locale: uiLocale });
  }, [choice, ready, userType, uiLocale]);

  // page views on route change
  useEffect(() => {
    if (!GA_ID || choice !== "granted") return;
    // gtag is defined by the init script (afterInteractive); wait for the consent update to have run
    let tries = 0;
    const fire = () => {
      if (window.gtag && isTrackingAllowed()) {
        track("page_view", { page_path: pathname + (search ? `?${search}` : ""), page_location: window.location.href });
        flushQueued();
      } else if (tries++ < 20) setTimeout(fire, 250);
    };
    fire();
  }, [pathname, search, choice]);

  // one-shot events queued by server actions (cookie "ar_evt"); dropped when analytics are declined
  useEffect(() => {
    if (choice === "denied") clearQueued();
  }, [choice, pathname]);

  // read depth (50% / 90%) on content pages, once per page
  useEffect(() => {
    if (!GA_ID || choice !== "granted") return;
    const type = pageContextType(pathname);
    if (!["blog", "question", "guide", "city", "category", "city_category"].includes(type)) return;
    const done = new Set<number>();
    const onScroll = () => {
      const h = document.documentElement;
      const pct = ((window.scrollY + window.innerHeight) / Math.max(h.scrollHeight, 1)) * 100;
      for (const m of [50, 90]) if (pct >= m && !done.has(m)) { done.add(m); track("read_depth", { percent: m }); }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [pathname, choice]);

  // delegated CTA clicks: <a data-track="name" data-track-page="city">
  useEffect(() => {
    if (!GA_ID) return;
    const onClick = (e: MouseEvent) => {
      const target = e.target as Element | null;
      const el = target?.closest?.("[data-track]") as HTMLElement | null;
      if (el) track("cta_click", { cta: el.dataset.track, link_url: el.getAttribute("href") ?? undefined });
      // generic: <a data-ev="select_item" data-ev-item-type="guide"> -> event select_item {item_type:"guide"}
      const ev = target?.closest?.("[data-ev]") as HTMLElement | null;
      if (ev?.dataset.ev) {
        const params: Record<string, string> = {};
        for (const [k, v] of Object.entries(ev.dataset)) if (k.startsWith("ev") && k !== "ev" && v) params[k.slice(2).replace(/([a-z])([A-Z])/g, "$1_$2").toLowerCase()] = v;
        track(ev.dataset.ev, params);
      }
      const a = target?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (a && /^https?:/i.test(a.getAttribute("href") ?? "") && a.hostname !== window.location.hostname) track("outbound_click", { link_domain: a.hostname, link_url: a.href });
    };
    const onSubmit = (e: Event) => {
      const f = e.target as HTMLFormElement | null;
      if (!f?.matches?.("form[data-search]")) return;
      const q = (f.querySelector('input[name="q"]') as HTMLInputElement | null)?.value?.trim();
      if (q) track("search", { search_term: q.slice(0, 80) });
    };
    const started = new WeakSet<Element>();
    const onFocus = (e: FocusEvent) => {
      const f = (e.target as Element | null)?.closest?.("form[data-form]") as HTMLElement | null;
      if (f && !started.has(f)) { started.add(f); track("form_start", { form: f.dataset.form }); }
    };
    const onToggle = (e: Event) => {
      const d = e.target as HTMLDetailsElement | null;
      if (d?.tagName === "DETAILS" && d.open && d.closest("[data-faq]")) {
        const all = Array.from(d.parentElement?.children ?? []);
        track("faq_open", { question_index: all.indexOf(d) + 1 });
      }
    };
    document.addEventListener("click", onClick);
    document.addEventListener("submit", onSubmit);
    document.addEventListener("focusin", onFocus);
    document.addEventListener("toggle", onToggle, true);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("submit", onSubmit);
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("toggle", onToggle, true);
    };
  }, []);

  if (!GA_ID) return null;
  const show = ready && (choice === null || reopen);
  const decide = (v: "granted" | "denied") => {
    saveChoice(v);
    setChoice(v);
    setReopen(false);
  };
  return (
    <>
      <Script id="ga-init" strategy="afterInteractive">{`
        window.dataLayer = window.dataLayer || [];
        window.gtag = function(){ dataLayer.push(arguments); };
        gtag('consent', 'default', { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
        gtag('js', new Date());
        gtag('config', '${GA_ID}', { send_page_view: false${GA_DEBUG ? ', debug_mode: true' : ''} });
      `}</Script>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" />
      {show && (
        <div role="dialog" aria-label={t.title} className="fixed bottom-0 inset-x-0 z-[100] bg-white border-t border-line shadow-lg p-4">
          <div className="container-x flex flex-col md:flex-row md:items-center gap-3 justify-between">
            <p className="text-[14px] text-ink-2 max-w-[760px]"><b className="text-ink">{t.title}</b> {t.text}</p>
            <div className="flex gap-2 shrink-0">
              <button type="button" onClick={() => decide("denied")} className="btn px-5 py-2.5 border border-line">{t.reject}</button>
              <button type="button" onClick={() => decide("granted")} className="btn btn-primary px-5 py-2.5">{t.accept}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function ConsentLink({ label }: { label: string }) {
  if (!GA_ID) return null;
  return (
    <button type="button" className="hover:text-white underline" onClick={() => window.dispatchEvent(new Event("ar-consent-open"))}>{label}</button>
  );
}

/** Fires an event once on mount and removes a one-shot query param (e.g. ?posted=1) so a refresh does not repeat it. */
export function TrackOnMount({ name, params, stripParam }: { name: string; params?: Record<string, string | number | undefined>; stripParam?: string }) {
  useEffect(() => {
    let tries = 0;
    const fire = () => {
      if (window.gtag && isTrackingAllowed()) track(name, params);
      else if (tries++ < 60) setTimeout(fire, 250);
    };
    fire();
    if (stripParam) {
      const u = new URL(window.location.href);
      if (u.searchParams.has(stripParam)) {
        u.searchParams.delete(stripParam);
        window.history.replaceState(null, "", u.pathname + (u.search || "") + u.hash);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

function pageContextType(pathname: string) {
  return pageContext(pathname).page_type;
}

function readQueued(): { name: string; params?: Record<string, string | number> }[] {
  try {
    const m = document.cookie.match(/(?:^|; )ar_evt=([^;]*)/);
    return m ? JSON.parse(decodeURIComponent(m[1])) : [];
  } catch {
    return [];
  }
}
function clearQueued() {
  document.cookie = "ar_evt=; Max-Age=0; path=/";
}
function flushQueued() {
  const q = readQueued();
  if (!q.length) return;
  clearQueued();
  for (const e of q) track(e.name, e.params);
}
