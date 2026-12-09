"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, isLive, type Business } from "@/lib/api";
import { kindLabel, mapsLink, timeIST } from "@/lib/format";
import { track } from "@/lib/track";
import { useCity } from "../City";
import { useLang, type Lang } from "../Lang";
import { Icon } from "../ui/Icon";
import { BizAvatar, EmptyState, ErrorState, PageHeader, Segmented } from "../ui/Primitives";

/*
  "Paas mein" (near me): every place in the city, nearest first, with live trucks at their current spot.

  Privacy: the phone's location never leaves the phone. We download the city's public places once and
  work out distances here. Only a chosen area NAME is remembered (localStorage); GPS is never stored.
  Cost: one public API call per visit (plus a refresh every 3 minutes while the tab is open). No map
  tiles, no paid services: the "radar" is a small SVG drawn from the coordinates we already have.
*/

type Spot = { lat: number; lng: number };
type Origin = Spot & { how: "gps" | "area" | "centre"; label: string };
type Filter = "all" | "live" | "food" | "cafe" | "turf" | "shop";
type Place = { b: Business; at: Spot; live: boolean; m: number; bearing: number };

const AREA_KEY = (city: string) => `nukkad.near.area.${city}`;
const REFRESH_MS = 300_000; // live trucks move; the list itself rarely changes
const MIN_GAP_MS = 60_000; // flicking back to the tab within a minute doesn't reload
const FAR_M = 30_000; // further than this from every place: you're not in this city

const FILTERS: Record<Filter, (b: Business, live: boolean) => boolean> = {
  all: () => true,
  live: (_, live) => live,
  food: (b) => b.kind === "food_truck" || b.kind === "street_stall" || b.kind === "restaurant",
  cafe: (b) => b.kind === "cafe" || b.kind === "bakery",
  turf: (b) => b.kind === "sports_venue",
  shop: (b) => b.kind === "shop",
};

const COPY = {
  en: {
    eyebrow: "Paas mein",
    title: "Near me",
    desc: "Food trucks, cafés and turfs around you, nearest first.",
    useLocation: "Use my location",
    locating: "Finding you…",
    privacy: "Your location stays on your phone. We never send or save it.",
    pickArea: "Or pick your area",
    denied: "Location is off for this site. Pick your area instead, or allow location in your browser settings.",
    unavailable: "Couldn't get your location. Pick your area instead.",
    far: (city: string) => `You look far from ${city}, so distances are from the city centre.`,
    from: { gps: "From where you are", area: (a: string) => `Around ${a}`, centre: (c: string) => `From ${c} city centre` },
    change: "Change",
    filters: { all: "All", live: "Live now", food: "Food", cafe: "Cafés", turf: "Turfs", shop: "Shops" } as Record<Filter, string>,
    walk: (min: number) => `${min} min walk`,
    live: "Live",
    updated: (m: number) => (m < 1 ? "updated just now" : m < 60 ? `updated ${m} min ago` : `updated ${Math.round(m / 60)} h ago`),
    directions: "Directions",
    none: "Nothing here yet",
    noneBody: "Try another filter, or look at what's on in the whole city.",
    noneLive: "No truck is live right now",
    noneLiveBody: "Trucks go live in the evening. Follow one to know when it parks.",
    seePulse: "See the city pulse",
    places: (n: number) => `${n} ${n === 1 ? "place" : "places"}`,
    radar: (n: number, r: string) => `Map of ${n} places within ${r} of you`,
    you: "You",
    soon: "Coming soon in this city",
    soonBody: "We're signing up food trucks, cafés and turfs here.",
    error: "Couldn't load places. Check your connection.",
    join: "Join the list",
    loading: "Loading places",
    filterLabel: "Show",
    till: (t: string) => `till ${t}`,
    opening: "Opening soon",
    kind: (k: string) => kindLabel[k] ?? k,
  },
  hi: {
    eyebrow: "पास में",
    title: "मेरे पास",
    desc: "आपके आस-पास के फ़ूड ट्रक, कैफ़े और टर्फ़, सबसे पास वाले पहले।",
    useLocation: "मेरी लोकेशन लें",
    locating: "ढूँढ रहे हैं…",
    privacy: "आपकी लोकेशन आपके फ़ोन में ही रहती है। हम इसे न भेजते हैं, न सेव करते हैं।",
    pickArea: "या अपना इलाका चुनें",
    denied: "इस साइट के लिए लोकेशन बंद है। अपना इलाका चुनें, या ब्राउज़र सेटिंग में लोकेशन चालू करें।",
    unavailable: "लोकेशन नहीं मिली। अपना इलाका चुनें।",
    far: (city: string) => `आप ${city} से दूर लगते हैं, इसलिए दूरी शहर के बीच से दिखा रहे हैं।`,
    from: { gps: "आप जहाँ हैं वहाँ से", area: (a: string) => `${a} के आस-पास`, centre: (c: string) => `${c} शहर के बीच से` },
    change: "बदलें",
    filters: { all: "सब", live: "अभी लाइव", food: "खाना", cafe: "कैफ़े", turf: "टर्फ़", shop: "दुकानें" } as Record<Filter, string>,
    walk: (min: number) => `${min} मिनट पैदल`,
    live: "लाइव",
    updated: (m: number) => (m < 1 ? "अभी अपडेट हुआ" : m < 60 ? `${m} मिनट पहले अपडेट` : `${Math.round(m / 60)} घंटे पहले अपडेट`),
    directions: "रास्ता",
    none: "यहाँ अभी कुछ नहीं",
    noneBody: "कोई और फ़िल्टर चुनें, या पूरे शहर में क्या चल रहा है देखें।",
    noneLive: "अभी कोई ट्रक लाइव नहीं है",
    noneLiveBody: "ट्रक शाम को लाइव होते हैं। किसी ट्रक को फ़ॉलो करें, लगते ही पता चलेगा।",
    seePulse: "शहर की पल्स देखें",
    places: (n: number) => `${n} ${n === 1 ? "जगह" : "जगहें"}`,
    radar: (n: number, r: string) => `आपसे ${r} के अंदर ${n} जगहों का नक्शा`,
    you: "आप",
    soon: "इस शहर में जल्द आ रहा है",
    soonBody: "हम यहाँ फ़ूड ट्रक, कैफ़े और टर्फ़ जोड़ रहे हैं।",
    error: "जगहें लोड नहीं हुईं। इंटरनेट चेक करें।",
    join: "लिस्ट में जुड़ें",
    loading: "जगहें लोड हो रही हैं",
    filterLabel: "दिखाएँ",
    till: (t: string) => `${t} तक`,
    opening: "जल्द खुलेगा",
    kind: (k: string) =>
      ({ food_truck: "फ़ूड ट्रक", street_stall: "ठेला", cafe: "कैफ़े", restaurant: "रेस्टोरेंट", bakery: "बेकरी", shop: "दुकान", sports_venue: "टर्फ़ / कोर्ट" })[k] ?? kindLabel[k] ?? k,
  },
} satisfies Record<Lang, unknown>;

/* ---------- geometry ---------- */

const toRad = (d: number) => (d * Math.PI) / 180;
const at = (c: [number, number]): Spot => ({ lng: c[0], lat: c[1] });

/** Great-circle distance in metres. */
function metres(a: Spot, b: Spot) {
  const R = 6_371_000;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Compass bearing from a to b, degrees clockwise from north. */
function bearing(a: Spot, b: Spot) {
  const y = Math.sin(toRad(b.lng - a.lng)) * Math.cos(toRad(b.lat));
  const x = Math.cos(toRad(a.lat)) * Math.sin(toRad(b.lat)) - Math.sin(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.cos(toRad(b.lng - a.lng));
  return (Math.atan2(y, x) * 180) / Math.PI;
}

const centre = (pts: Spot[]): Spot => ({ lat: pts.reduce((s, p) => s + p.lat, 0) / pts.length, lng: pts.reduce((s, p) => s + p.lng, 0) / pts.length });

const distLabel = (m: number) => (m < 950 ? `${Math.max(50, Math.round(m / 50) * 50)} m` : `${(m / 1000).toFixed(m < 9950 ? 1 : 0)} km`);
const walkMin = (m: number) => Math.max(1, Math.round(m / 80)); // about 4.8 km/h

/** Ring spacing for the radar: a round number so the rings read like a map scale. */
function rings(maxM: number) {
  const step = [250, 500, 1000, 2000, 5000, 10_000].find((s) => maxM / s <= 3) ?? 20_000;
  const n = Math.max(1, Math.ceil(maxM / step));
  return { step, n, radius: step * n };
}

const placeHref = (b: Business) => (b.kind === "sports_venue" ? `/play/${b.slug}` : `/b/${b.slug}`);
const minutesAgo = (iso?: string) => (iso ? Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000)) : undefined);

/* ---------- data ---------- */

/** All public places in the city. The API caps a page at 50; past that we ask once per kind. */
async function loadPlaces(city: string): Promise<Business[]> {
  const first = await api<{ items: Business[] }>(`/api/businesses?city=${encodeURIComponent(city)}&limit=50`, { auth: false });
  if (first.items.length < 50) return first.items;
  const kinds = ["food_truck", "street_stall", "cafe", "restaurant", "bakery", "shop", "sports_venue"];
  const pages = await Promise.all(kinds.map((k) => api<{ items: Business[] }>(`/api/businesses?city=${encodeURIComponent(city)}&kind=${k}&limit=50`, { auth: false }).then((r) => r.items)));
  const seen = new Map<string, Business>();
  for (const b of [...first.items, ...pages.flat()]) seen.set(b._id, b);
  return [...seen.values()];
}

/* ---------- radar ---------- */

const SIZE = 320;
const MID = SIZE / 2;
const R_MAX = 138;
const R_MIN = 20; // keep dots clear of the "you" marker

/** Square-root scale: spreads out the places close to you, where it matters, and still fits the far ones. */
const radial = (m: number, radius: number) => R_MIN + (R_MAX - R_MIN) * Math.sqrt(Math.min(m, radius) / radius);
const DIAG = Math.SQRT1_2;

/** Dot positions; places that would sit on top of each other are fanned out in a small ring. */
function spread(places: Place[], radius: number) {
  const pts = places.map((p) => {
    const r = radial(p.m, radius);
    return { p, x: MID + r * Math.sin(toRad(p.bearing)), y: MID - r * Math.cos(toRad(p.bearing)) };
  });
  const groups = new Map<string, typeof pts>();
  for (const q of pts) {
    const k = `${Math.round(q.x / 8)}:${Math.round(q.y / 8)}`;
    groups.set(k, [...(groups.get(k) ?? []), q]);
  }
  for (const g of groups.values())
    if (g.length > 1)
      g.forEach((q, i) => {
        const a = (2 * Math.PI * i) / g.length;
        q.x += 12 * Math.cos(a);
        q.y += 12 * Math.sin(a);
      });
  return pts;
}

function Radar({ places, radius, step, n, label, you, focus, onPick }: { places: Place[]; radius: number; step: number; n: number; label: string; you: string; focus: string | null; onPick: (id: string) => void }) {
  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={label} className="near-radar mx-auto block w-full max-w-[15rem] sm:max-w-[18rem] lg:max-w-[20rem]">
      <circle cx={MID} cy={MID} r={R_MAX + 8} className="fill-surface stroke-line" />
      {Array.from({ length: n }, (_, i) => (i + 1) * step).map((r) => (
        <g key={r}>
          <circle cx={MID} cy={MID} r={radial(r, radius)} fill="none" className="stroke-line" strokeDasharray={r === radius ? undefined : "3 5"} />
          {/* scale labels sit south-east, away from the N mark */}
          <text x={MID + radial(r, radius) * DIAG + 3} y={MID + radial(r, radius) * DIAG + 10} className="fill-ink-3 text-[9px] font-medium tabular-nums">{distLabel(r)}</text>
        </g>
      ))}
      <text x={MID} y={MID - R_MAX - 14} textAnchor="middle" className="fill-ink-3 text-[10px] font-semibold">N</text>
      <g className="near-sweep" style={{ transformOrigin: `${MID}px ${MID}px` }}>
        <path d={`M${MID} ${MID} L${MID} ${MID - R_MAX} A${R_MAX} ${R_MAX} 0 0 1 ${MID + R_MAX * Math.sin(Math.PI / 6)} ${MID - R_MAX * Math.cos(Math.PI / 6)} Z`} className="fill-accent/10" />
      </g>
      {spread(places, radius).map(({ p, x, y }) => {
        const on = focus === p.b._id;
        return (
          <g key={p.b._id} transform={`translate(${x} ${y})`} onClick={() => onPick(p.b._id)} className="cursor-pointer">
            <title>{`${p.b.name} · ${distLabel(p.m)}`}</title>
            {p.live && <circle r={13} className="near-ping fill-success/25" />}
            <circle r={on ? 13 : 11} className={on ? "fill-ink stroke-surface" : p.live ? "fill-success-soft stroke-success" : "fill-subtle stroke-line-strong"} strokeWidth={1.5} />
            <text textAnchor="middle" dominantBaseline="central" fontSize={on ? 13 : 11}>{p.b.emoji}</text>
          </g>
        );
      })}
      <circle cx={MID} cy={MID} r={7} className="fill-accent stroke-surface" strokeWidth={2.5} />
      <circle cx={MID} cy={MID} r={7} className="near-you fill-accent/40" />
      <text x={MID} y={MID + 20} textAnchor="middle" className="fill-ink text-[10px] font-semibold">{you}</text>
    </svg>
  );
}

/* ---------- page ---------- */

/** Everything resets when the city changes: places, starting point, filter. */
export default function Near() {
  const { city } = useCity();
  return <NearCity key={city.slug} />;
}

function NearCity() {
  const { city } = useCity();
  const { lang } = useLang();
  const c = COPY[lang];
  const [items, setItems] = useState<Business[] | null>(null);
  const [err, setErr] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [origin, setOrigin] = useState<Origin | null>(null);
  const [locating, setLocating] = useState(false);
  const [locErr, setLocErr] = useState<"denied" | "unavailable" | null>(null);
  const [picking, setPicking] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [focus, setFocus] = useState<string | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const locateBtn = useRef<HTMLButtonElement>(null);
  const fromRef = useRef<HTMLParagraphElement>(null);
  const moveFocus = useRef<"locate" | "from" | null>(null);
  const gpsTurn = useRef(0); // a newer choice (area, or another GPS tap) wins over a late GPS answer

  // Places: on load, then every few minutes while the tab is visible (live trucks move).
  useEffect(() => {
    let alive = true;
    let id: ReturnType<typeof setInterval> | undefined;
    let last = 0;
    const load = () => {
      last = Date.now();
      loadPlaces(city.slug)
        .then((r) => alive && (setItems(r), setErr(false)))
        .catch(() => alive && setErr(true));
    };
    const start = () => {
      if (id) clearInterval(id);
      id = setInterval(load, REFRESH_MS);
    };
    const onVis = () => {
      if (document.hidden) {
        if (id) clearInterval(id);
        id = undefined;
      } else {
        if (Date.now() - last > MIN_GAP_MS) load();
        start();
      }
    };
    load();
    start();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      alive = false;
      if (id) clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [city.slug, attempt]);

  // Keyboard focus follows the screen that replaced the button you pressed.
  useEffect(() => {
    const to = moveFocus.current;
    moveFocus.current = null;
    if (to === "locate") locateBtn.current?.focus();
    if (to === "from") fromRef.current?.focus();
  });

  // Areas we have places in, each with its centre point.
  const areas = useMemo(() => {
    const by = new Map<string, Spot[]>();
    for (const b of items ?? []) if (b.area) by.set(b.area, [...(by.get(b.area) ?? []), at(b.location.coordinates)]);
    return [...by.entries()].map(([name, pts]) => ({ name, at: centre(pts), n: pts.length })).sort((a, b) => a.name.localeCompare(b.name));
  }, [items]);
  const cityCentre = useMemo(() => (items?.length ? centre(items.map((b) => at(b.location.coordinates))) : null), [items]);

  const chooseArea = useCallback(
    (name: string, byHand = true) => {
      const a = areas.find((x) => x.name === name);
      if (!a) return;
      gpsTurn.current++;
      setLocating(false);
      setOrigin({ ...a.at, how: "area", label: a.name });
      setPicking(false);
      if (byHand) moveFocus.current = "from";
      try {
        localStorage.setItem(AREA_KEY(city.slug), a.name);
      } catch {}
    },
    [areas, city.slug]
  );

  const locate = useCallback((onFail?: () => void) => {
    if (!("geolocation" in navigator)) {
      setLocErr("unavailable");
      return onFail?.();
    }
    const turn = ++gpsTurn.current;
    setLocating(true);
    setLocErr(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (turn !== gpsTurn.current) return;
        setLocating(false);
        setPicking(false);
        moveFocus.current = "from";
        setOrigin({ lat: pos.coords.latitude, lng: pos.coords.longitude, how: "gps", label: "" });
      },
      (e) => {
        if (turn !== gpsTurn.current) return;
        setLocating(false);
        setLocErr(e.code === e.PERMISSION_DENIED ? "denied" : "unavailable");
        if (onFail) onFail();
        else setPicking(true);
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 }
    );
  }, []);

  // First load in this city: reuse a location permission already given, else this city's saved area.
  const started = useRef(false);
  useEffect(() => {
    if (!items || started.current) return;
    started.current = true;
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(AREA_KEY(city.slug));
    } catch {}
    const fallback = () => {
      if (saved && areas.some((a) => a.name === saved)) chooseArea(saved, false);
    };
    if (navigator.permissions?.query) {
      navigator.permissions
        .query({ name: "geolocation" })
        .then((p) => (p.state === "granted" ? locate(fallback) : fallback()))
        .catch(fallback);
    } else fallback();
  }, [items, areas, chooseArea, locate, city.slug]);

  // GPS far from every place (another city, or a wrong fix): measure from the city centre instead.
  const here = useMemo<Origin | null>(() => {
    if (!origin || !items?.length || !cityCentre) return origin;
    if (origin.how !== "gps") return origin;
    const nearest = Math.min(...items.map((b) => metres(origin, at(b.location.coordinates))));
    return nearest > FAR_M ? { ...cityCentre, how: "centre", label: city.name } : origin;
  }, [origin, items, cityCentre, city.name]);
  const far = here?.how === "centre" && origin?.how === "gps";

  const places = useMemo<Place[]>(() => {
    if (!items || !here) return [];
    return items
      .map((b) => {
        const live = isLive(b);
        const spot = live && b.live?.location ? at(b.live.location.coordinates) : at(b.location.coordinates);
        return { b, at: spot, live, m: metres(here, spot), bearing: bearing(here, spot) };
      })
      .sort((a, b) => a.m - b.m);
  }, [items, here]);

  const counts = Object.fromEntries((Object.keys(FILTERS) as Filter[]).map((f) => [f, places.filter((p) => FILTERS[f](p.b, p.live)).length])) as Record<Filter, number>;
  const options = (Object.keys(FILTERS) as Filter[]).filter((f) => f === "all" || f === "live" || counts[f] > 0);
  const active: Filter = options.includes(filter) ? filter : "all"; // a filter this city has nothing for falls back to All
  const shown = places.filter((p) => FILTERS[active](p.b, p.live));
  // Radar scale: fit the nearest 80% so one far-off turf doesn't shrink everything else to a dot.
  const fit = shown.length ? shown[Math.min(shown.length - 1, Math.max(0, Math.ceil(shown.length * 0.8) - 1))].m : 1000;
  const scale = rings(Math.max(400, fit));

  const pick = (id: string) => {
    setFocus(id);
    listRef.current?.querySelector(`[data-id="${id}"]`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  const fromLabel = !here ? "" : here.how === "gps" ? c.from.gps : here.how === "area" ? c.from.area(here.label) : c.from.centre(here.label);

  if (city.status === "coming_soon")
    return (
      <main className="page">
        <PageHeader eyebrow={c.eyebrow} title={c.title} description={c.desc} />
        <EmptyState className="mt-8" icon="store" title={c.soon} body={c.soonBody} action={<Link href="/#business" className="btn-primary">{c.join}</Link>} />
      </main>
    );

  return (
    <main className="page">
      <PageHeader
        eyebrow={
          <span className="flex items-center gap-2">
            <Icon name="pin" size={14} /> {c.eyebrow} · {city.name}
          </span>
        }
        title={c.title}
        description={c.desc}
      />

      {/* Always in the page so screen readers announce the message when it appears. */}
      <div role="status" aria-live="polite">
        {(!here || picking) && locErr && <p className="mt-6 max-w-xl rounded-md bg-warning-soft px-3 py-2 text-sm text-warning">{locErr === "denied" ? c.denied : c.unavailable}</p>}
        {here && !picking && far && <p className="mt-6 rounded-md bg-info-soft px-3 py-2 text-sm text-info">{c.far(city.name)}</p>}
      </div>

      {err && !items ? (
        <div className="mt-8">
          <ErrorState message={c.error} onRetry={() => (setErr(false), setAttempt((n) => n + 1))} />
        </div>
      ) : !items ? (
        <div aria-busy="true" aria-label={c.loading} className="mt-8 grid gap-8 lg:grid-cols-[20rem_minmax(0,1fr)]">
          <div className="skeleton mx-auto aspect-square w-full max-w-[15rem] rounded-full sm:max-w-[18rem] lg:max-w-[20rem]" />
          <div className="space-y-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="skeleton h-16" />
            ))}
          </div>
        </div>
      ) : !here || picking ? (
        /* Where are you? GPS first, area as the always-available fallback. */
        <section aria-labelledby="near-where" className="mt-8 max-w-xl">
          <h2 id="near-where" className="sr-only">{c.useLocation}</h2>
          <button ref={locateBtn} type="button" onClick={() => locate()} disabled={locating} className="btn-primary btn-lg w-full sm:w-auto">
            <Icon name="navigation" size={18} />
            {locating ? c.locating : c.useLocation}
          </button>
          <p className="hint mt-2 flex items-start gap-1.5">
            <Icon name="lock" size={14} className="mt-0.5 shrink-0" />
            {c.privacy}
          </p>
          <p className="label mt-6">{c.pickArea}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {areas.map((a) => (
              <button key={a.name} type="button" onClick={() => chooseArea(a.name)} className="chip" aria-pressed={here?.how === "area" && here.label === a.name}>
                {a.name}
                <span className="tabular-nums text-ink-3">{a.n}</span>
              </button>
            ))}
          </div>
        </section>
      ) : (
        <>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <p ref={fromRef} tabIndex={-1} className="flex items-center gap-2 text-sm text-ink-2 outline-none">
              <Icon name={here.how === "gps" ? "navigation" : "pin"} size={15} className="text-accent-ink" />
              <span className="font-medium text-ink">{fromLabel}</span>
              <button type="button" onClick={() => ((moveFocus.current = "locate"), setPicking(true))} className="link text-sm">{c.change}</button>
            </p>
            <Segmented
              className="max-w-full"
              label={c.filterLabel}
              options={options.map((f) => ({ value: f, label: c.filters[f], count: counts[f] }))}
              value={active}
              onChange={(f) => (setFilter(f), setFocus(null))}
            />
          </div>

          <div className="mt-6 grid gap-8 lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start">
            <div className="lg:sticky lg:top-24">
              <Radar places={shown} radius={scale.radius} step={scale.step} n={scale.n} label={c.radar(shown.length, distLabel(scale.radius))} you={c.you} focus={focus} onPick={pick} />
              <p className="mt-2 text-center text-xs text-ink-3">{c.places(shown.length)}</p>
            </div>

            {shown.length === 0 ? (
              <EmptyState
                icon={active === "live" ? "truck" : "pin"}
                title={active === "live" ? c.noneLive : c.none}
                body={active === "live" ? c.noneLiveBody : c.noneBody}
                action={<Link href="/pulse" className="btn-secondary">{c.seePulse}</Link>}
              />
            ) : (
              <ul ref={listRef} className="divide-y divide-line border-y border-line">
                {shown.map((p) => {
                  const ago = p.live ? minutesAgo(p.b.live?.updatedAt) : undefined;
                  const soon = p.b.opening?.status === "coming_soon";
                  return (
                    <li key={p.b._id} data-id={p.b._id} className={`flex items-center gap-3 py-3 transition-colors ${focus === p.b._id ? "bg-subtle" : ""}`}>
                      <Link href={placeHref(p.b)} className="flex min-w-0 flex-1 items-center gap-3" onFocus={() => setFocus(p.b._id)}>
                        <BizAvatar b={p.b} size={44} />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-2">
                            <span className="truncate font-semibold text-ink">{p.b.name}</span>
                            {p.live && (
                              <span className="badge-success inline-flex shrink-0 items-center gap-1">
                                <span className="live-dot" /> {c.live}
                              </span>
                            )}
                            {soon && <span className="badge-warning shrink-0">{c.opening}</span>}
                          </span>
                          <span className="mt-0.5 block truncate text-sm text-ink-2">
                            {c.kind(p.b.kind)} · {p.live && p.b.live?.spot ? p.b.live.spot : p.b.area}
                          </span>
                          <span className="mt-0.5 block text-xs text-ink-3">
                            <span className="font-semibold tabular-nums text-ink">{distLabel(p.m)}</span>
                            {p.m < 3000 && <> · {c.walk(walkMin(p.m))}</>}
                            {p.live && p.b.live?.until && <> · {c.till(timeIST(p.b.live.until))}</>}
                            {ago !== undefined && <> · {c.updated(ago)}</>}
                          </span>
                        </span>
                      </Link>
                      {!soon && (
                        <a
                          href={mapsLink([p.at.lng, p.at.lat])}
                          target="_blank"
                          rel="noreferrer"
                          onClick={() => track("directions_tap", { slug: p.b.slug })}
                          className="btn-secondary btn-sm shrink-0"
                          aria-label={`${c.directions}: ${p.b.name}`}
                        >
                          <Icon name="navigation" size={15} />
                          <span className="hidden sm:inline">{c.directions}</span>
                        </a>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </>
      )}
    </main>
  );
}
