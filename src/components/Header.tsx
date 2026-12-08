"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { track } from "@/lib/track";
import { BRAND } from "@/lib/brand";
import { useAuth } from "./Auth";
import { useCity } from "./City";
import { useLang, type Key } from "./Lang";
import { useMenu } from "./ui/overlay";
import { Icon, type IconName } from "./ui/Icon";

const links: { href: string; label: Key; icon: IconName }[] = [
  { href: "/pulse", label: "pulse", icon: "pulse" },
  { href: "/play", label: "play", icon: "play" },
  { href: "/tournaments", label: "compete", icon: "trophy" },
  { href: "/creators", label: "creators", icon: "camera" },
];

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`) || (href === "/play" && path === "/bookings"));

const UNREAD_EVERY = 120_000;

/** Unread notification count: on route change, every 2 minutes while the tab is visible, and right away when
    the tab comes back. A hidden tab makes no requests (saves the phone's data and the API's free tier). */
function useUnread(enabled: boolean, path: string) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let id: ReturnType<typeof setInterval> | undefined;
    const load = () => api<{ unread: number }>("/api/me/notifications/unread").then((r) => setN(r.unread)).catch(() => {});
    const start = () => {
      if (id) clearInterval(id);
      id = setInterval(load, UNREAD_EVERY);
    };
    const onVisibility = () => {
      if (document.hidden) {
        if (id) clearInterval(id);
        id = undefined;
      } else {
        load();
        start();
      }
    };
    if (!document.hidden) {
      load();
      start();
    }
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      if (id) clearInterval(id);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [enabled, path]);
  return enabled ? n : 0;
}

const menuMotion = { initial: { opacity: 0, y: -4 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -4 }, transition: { duration: 0.12 } };

function CityPicker({ dark }: { dark: boolean }) {
  const { city, cities, setCity } = useCity();
  const [open, setOpen] = useState(false);
  const ref = useMenu<HTMLDivElement>(open, () => setOpen(false));
  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`City: ${city.name}`}
        className={`flex h-11 max-w-[9rem] items-center gap-1 rounded-md px-2 text-sm font-medium md:h-9 transition-colors ${dark ? "text-white/85 hover:bg-white/10" : "text-ink-2 hover:bg-subtle hover:text-ink"}`}
      >
        <Icon name="pin" size={15} />
        <span className="truncate">{city.name}</span>
        <Icon name="chevronDown" size={14} className="opacity-60" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div {...menuMotion} role="menu" className="absolute left-0 top-12 z-50 w-60 md:top-10 rounded-lg border border-line bg-surface p-1 text-ink shadow-pop">
            <p className="px-2.5 pb-1 pt-1.5 text-xs font-medium text-ink-3">Choose your city</p>
            {cities.map((c) => (
              <button
                key={c.slug}
                role="menuitemradio"
                aria-checked={c.slug === city.slug}
                onClick={() => {
                  setCity(c.slug);
                  setOpen(false);
                }}
                className="flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-sm hover:bg-subtle"
              >
                <span className="flex items-center gap-2">
                  <Icon name="check" size={15} className={c.slug === city.slug ? "text-ink" : "invisible"} />
                  {c.name}
                </span>
                <span className={c.status === "live" ? "badge-success" : c.status === "launching" ? "badge-warning" : "badge"}>
                  {c.status === "live" ? "Live" : c.status === "launching" ? "Launching" : "Soon"}
                </span>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function AccountMenu({ dark }: { dark: boolean }) {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useMenu<HTMLDivElement>(open, () => setOpen(false));
  if (!user) return null;
  const business = user.role === "merchant" || user.role === "admin";
  const groups: { label?: string; items: { href: string; label: string; icon: IconName }[] }[] = [
    {
      items: [
        { href: "/me", label: "My coupons & points", icon: "ticket" },
        { href: "/bookings", label: "My bookings", icon: "calendar" },
        { href: "/inbox", label: "Notifications", icon: "bell" },
        { href: "/creator", label: "Creator studio", icon: "camera" },
      ],
    },
    ...(business || user.role === "organizer"
      ? [
          {
            label: "Manage",
            items: [
              ...(business ? [{ href: "/merchant", label: "Business dashboard", icon: "store" as IconName }, { href: "/merchant/venue", label: "Venue calendar", icon: "calendar" as IconName }] : []),
              ...(user.role === "organizer" || user.role === "admin" ? [{ href: "/host", label: "Organiser console", icon: "trophy" as IconName }] : []),
              ...(user.role === "admin" ? [{ href: "/admin", label: "Listings to approve", icon: "check" as IconName }] : []),
            ],
          },
        ]
      : []),
    ...(user.role === "user" ? [{ items: [{ href: "/list", label: "List your business", icon: "plus" as IconName }] }] : []),
  ];
  // Google accounts have no login phone; fall back to the email
  const initial = (user.name || user.email || user.phone || "?").trim().slice(0, 1).toUpperCase();
  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        aria-label="Account"
        aria-expanded={open}
        className="group grid size-11 place-items-center rounded-full md:size-9"
      >
        <span className={`grid size-8 place-items-center rounded-full text-[13px] font-semibold transition ${dark ? "bg-white/15 text-white group-hover:bg-white/25" : "bg-ink text-white group-hover:bg-ink-2"}`}>{initial}</span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div {...menuMotion} className="absolute right-0 top-12 z-50 w-64 md:top-10 rounded-lg border border-line bg-surface p-1 text-ink shadow-pop">
            <div className="px-2.5 py-2">
              <p className="truncate text-sm font-semibold">{user.name ?? "Your account"}</p>
              {(user.phone || user.email) && <p className="truncate text-xs text-ink-3">{user.phone ? `+91 ${user.phone}` : user.email}</p>}
            </div>
            {groups.map((g, gi) => (
              <div key={gi} className="border-t border-line py-1">
                {g.label && <p className="px-2.5 pb-1 pt-1.5 text-xs font-medium text-ink-3">{g.label}</p>}
                {g.items.map((i) => (
                  <Link key={i.href} href={i.href} onClick={() => setOpen(false)} className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm hover:bg-subtle">
                    <Icon name={i.icon} size={16} className="text-ink-3" />
                    {i.label}
                  </Link>
                ))}
              </div>
            ))}
            <div className="border-t border-line pt-1">
              <button
                onClick={() => {
                  logout();
                  setOpen(false);
                }}
                className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm text-danger hover:bg-danger-soft"
              >
                <Icon name="logout" size={16} />
                Log out
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Header() {
  const path = usePathname();
  const { user, withLogin } = useAuth();
  const unread = useUnread(!!user, path);
  const { lang, setLang, t } = useLang();
  // every page, landing included, now sits on the light paper background
  const dark = false;
  const iconBtn = dark ? "text-white/85 hover:bg-white/10 hover:text-white" : "text-ink-2 hover:bg-subtle hover:text-ink";

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-50 pt-[env(safe-area-inset-top)] transition-colors duration-200 ${dark ? "border-b border-transparent text-white" : "border-b border-line bg-cream/90 text-ink backdrop-blur-md"}`}
      >
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-3 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-1 sm:gap-3">
            <Link href="/" aria-label={`${BRAND.name} home`} className="flex min-h-11 shrink-0 items-center gap-2 rounded-md pr-1 font-display text-xl tracking-normal">
              <span className="grid size-8 place-items-center rounded-md bg-accent pb-0.5 font-display text-[20px] leading-none text-ink">न</span>
              <span className="hidden sm:inline">{BRAND.name}</span>
            </Link>
            <CityPicker dark={dark} />
          </div>

          <nav aria-label="Sections" className="hidden h-full items-stretch gap-1 md:flex">
            {links.map((l) => {
              const active = isActive(path, l.href);
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex items-center px-3 text-sm font-medium transition-colors ${active ? (dark ? "text-white" : "text-ink") : dark ? "text-white/70 hover:text-white" : "text-ink-3 hover:text-ink"}`}
                >
                  {t(l.label)}
                  {active && <span className="absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-accent" />}
                </Link>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-1">
            <button
              onClick={() => {
                const to = lang === "en" ? "hi" : "en";
                track("lang_switch", { to });
                setLang(to);
              }} aria-label="Switch language" title={lang === "en" ? "हिंदी में देखें" : "View in English"} className={`grid h-11 min-w-11 place-items-center rounded-md px-1.5 text-[13px] font-semibold transition-colors md:h-9 md:min-w-9 ${iconBtn}`}>
              {lang === "en" ? "हिं" : "EN"}
            </button>
            {user && (
              <Link href="/inbox" aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`} className={`relative grid size-11 place-items-center rounded-md transition-colors md:size-9 ${iconBtn}`}>
                <Icon name="bell" size={18} />
                {unread > 0 && (
                  <span className="absolute right-1.5 top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-danger px-1 text-[10px] font-bold leading-none text-white ring-2 ring-cream">
                    {unread > 9 ? "9+" : unread}
                  </span>
                )}
              </Link>
            )}
            {user ? (
              <span className="ml-1"><AccountMenu dark={dark} /></span>
            ) : (
              <button onClick={() => withLogin()} className={`ml-1 ${dark ? "btn btn-sm bg-white text-ink hover:bg-white/90" : "btn-primary btn-sm"}`}>
                {t("login")}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* phones: app-style tab bar, thumb-reachable */}
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-50 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden">
        <div className="mx-auto grid h-16 max-w-md grid-cols-5">
          {[{ href: "/", label: "home" as Key, icon: "home" as IconName }, ...links.slice(0, 3), { href: "/me", label: "me" as Key, icon: "user" as IconName }].map((l) => {
            const active = isActive(path, l.href);
            return (
              <Link key={l.href} href={l.href} aria-current={active ? "page" : undefined} className={`relative flex flex-col items-center justify-center gap-1 font-medium transition-colors ${lang === "hi" ? "text-[13px]" : "text-xs"} ${active ? "text-ink" : "text-ink-3"}`}>
                {active && <span className="absolute inset-x-6 top-0 h-0.5 rounded-b-full bg-accent" />}
                <Icon name={l.icon} size={22} strokeWidth={active ? 2 : 1.75} />
                <span>{t(l.label)}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
