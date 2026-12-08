/*
 * First-party, cookie-less counting (docs/launch/analytics.md, section 5).
 *
 * - Events go to POST {API}/api/t as text/plain (a CORS "simple request": no preflight), batched:
 *   10 events, 5 seconds, or when the tab is hidden (sendBeacon then).
 * - No cookies, no login token, no user id, phone, name, coupon code or anything typed.
 *   A random id per browser tab (sessionStorage) groups one visit; it dies with the tab.
 * - The first-touch campaign (utm_*) is kept in localStorage so it can be stamped on the
 *   account at sign-up, then stripped from the address bar so re-shared links don't carry it.
 * - Browsers sending Global Privacy Control or Do Not Track send nothing.
 * - If the endpoint is missing or fails, nothing happens: counting must never break the app.
 */
import { API_URL } from "./api";

export type WebEvent = "page_view" | "gate_shown" | "claim_tap" | "coupon_open" | "book_start" | "share" | "directions_tap" | "call_tap" | "list_start" | "lang_switch";
export type GateAction = "claim" | "follow" | "notify" | "book" | "rsvp" | "join" | "list";
export type Utm = { source: string; medium?: string; campaign?: string; content?: string };
export type Acq = Utm & { landedAt: string };

/** The fixed UTM vocabulary (analytics.md 7.1). "share" covers links shared from inside the app. */
const SOURCES = new Set(["instagram", "whatsapp", "flyer", "gbp", "reddit", "college", "share"]);
const MEDIUMS = new Set(["post", "status", "qr", "profile", "share"]);
const SLUG = /^[a-z0-9_-]{1,32}$/;

const SRC_KEY = "nk.src";
const SID_KEY = "nk.sid";
const STAFF_KEY = "nk.staff";

type Item = { n: WebEvent; t: number; p: string; props?: Record<string, string>; first?: boolean; utm?: Utm; ch?: string; ref?: string };

const queue: Item[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;
let staff = false;
let lang = "en";
let listening = false;

const browser = () => typeof window !== "undefined";
const optedOut = () => {
  const n = navigator as Navigator & { globalPrivacyControl?: boolean };
  return n.globalPrivacyControl === true || n.doNotTrack === "1";
};

function store(kind: "local" | "session") {
  try {
    return kind === "local" ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

function sid() {
  const s = store("session");
  let id = s?.getItem(SID_KEY) ?? null;
  if (!id) {
    id = (crypto.randomUUID?.() ?? `${Math.random()}${Date.now()}`).replace(/[^a-z0-9]/gi, "").slice(0, 12);
    s?.setItem(SID_KEY, id);
  }
  return id;
}

/** Owner, merchant and admin browsing is marked so reports can leave it out, even after they log out. */
export function setStaff(on: boolean) {
  if (!browser()) return;
  if (on) store("local")?.setItem(STAFF_KEY, "1");
  staff = on || store("local")?.getItem(STAFF_KEY) === "1";
}

export function setTrackLang(l: string) {
  lang = l;
}

function body(items: Item[]) {
  return JSON.stringify({ sid: sid(), staff: staff || store("local")?.getItem(STAFF_KEY) === "1", lang, e: items });
}

function flush(beacon = false) {
  if (timer) clearTimeout(timer);
  timer = undefined;
  if (!queue.length) return;
  const data = body(queue.splice(0, 20));
  const url = `${API_URL}/api/t`;
  try {
    if (beacon && navigator.sendBeacon && navigator.sendBeacon(url, new Blob([data], { type: "text/plain" }))) return;
    void fetch(url, { method: "POST", body: data, keepalive: true, credentials: "omit", headers: { "content-type": "text/plain" } }).catch(() => {});
  } catch {
    /* never let counting break the page */
  }
}

function listen() {
  if (listening) return;
  listening = true;
  document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && flush(true));
  window.addEventListener("pagehide", () => flush(true));
}

function push(item: Omit<Item, "t" | "p">) {
  if (!browser() || optedOut()) return;
  listen();
  queue.push({ ...item, t: Date.now(), p: window.location.pathname.slice(0, 120) });
  if (queue.length >= 10) flush();
  else timer ??= setTimeout(() => flush(), 5000);
}

/** Count a tap. Props must be ids, slugs or fixed words, never anything a person typed. */
export function track(n: Exclude<WebEvent, "page_view">, props?: Record<string, string | undefined>) {
  const clean = props && Object.fromEntries(Object.entries(props).filter(([, v]) => v).map(([k, v]) => [k, String(v).slice(0, 40)]));
  push({ n, props: clean && Object.keys(clean).length ? clean : undefined });
}

export function pageView(first?: { utm?: Utm; ch: string; ref?: string }) {
  push(first ? { n: "page_view", first: true, utm: first.utm, ch: first.ch, ref: first.ref || undefined } : { n: "page_view" });
}

/** Where this visit came from (analytics.md 7.3): a valid utm_source, else the referrer's site, else direct. */
function channel(utm: Utm | undefined, ref: string) {
  if (utm) return utm.source;
  if (!ref) return "direct";
  if (/(^|\.)instagram\.com$/.test(ref)) return "instagram";
  if (/(^|\.)reddit\.com$/.test(ref)) return "reddit";
  if (/(^|\.)google\.[a-z.]+$/.test(ref)) return "google";
  if (/(^|\.)facebook\.com$/.test(ref)) return "facebook";
  if (ref === "wa.me" || /(^|\.)whatsapp\.com$/.test(ref)) return "whatsapp";
  return "referral";
}

/**
 * First load only: read utm_*, remember the first touch (never overwritten), work out the channel,
 * then remove the utm_* params from the address bar.
 */
export function captureLanding(): { utm?: Utm; ch: string; ref?: string } {
  const url = new URL(window.location.href);
  const q = (k: string) => url.searchParams.get(`utm_${k}`)?.trim().toLowerCase() || undefined;
  const source = q("source");
  const medium = q("medium");
  const campaign = q("campaign");
  const content = q("content");
  const utm: Utm | undefined =
    source && SOURCES.has(source)
      ? {
          source,
          ...(medium && MEDIUMS.has(medium) ? { medium } : {}),
          ...(campaign && SLUG.test(campaign) ? { campaign } : {}),
          ...(content && SLUG.test(content) ? { content } : {}),
        }
      : undefined;

  let ref = "";
  try {
    const host = document.referrer ? new URL(document.referrer).hostname : "";
    ref = host && host !== window.location.hostname ? host : "";
  } catch {}

  const local = store("local");
  if (utm && local && !local.getItem(SRC_KEY)) {
    try {
      local.setItem(SRC_KEY, JSON.stringify({ ...utm, landedAt: new Date().toISOString() } satisfies Acq));
    } catch {}
  }

  const tagged = [...url.searchParams.keys()].filter((k) => k.startsWith("utm_"));
  if (tagged.length) {
    tagged.forEach((k) => url.searchParams.delete(k));
    try {
      window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
    } catch {}
  }
  return { utm, ch: channel(utm, ref), ref };
}

/** The first-touch campaign, sent once with login so a new account remembers how it found us. */
export function getAcq(): Acq | undefined {
  try {
    const v = JSON.parse(store("local")?.getItem(SRC_KEY) ?? "null") as Acq | null;
    return v && typeof v.source === "string" && SOURCES.has(v.source) ? v : undefined;
  } catch {
    return undefined;
  }
}
