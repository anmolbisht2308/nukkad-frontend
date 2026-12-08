"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { useAuth } from "./Auth";
import { useLang } from "./Lang";
import { onShare, type ShareWhat } from "./ui/Share";

/** The API accepts biz | deal | game | tournament | pulse | app; the app's extra share kinds fold into those. */
const SHARE_WHAT: Record<ShareWhat, string> = { biz: "biz", live: "biz", deal: "deal", game: "game", booking: "game", tournament: "tournament", pulse: "pulse", event: "app", app: "app" };
import { captureLanding, pageView, setStaff, setTrackLang, track } from "@/lib/track";

/** Counts page views (one per pathname) and shares. Renders nothing. See lib/track.ts for what is and isn't sent. */
export function Tracker() {
  const path = usePathname();
  const { user } = useAuth();
  const { lang } = useLang();
  const first = useRef(true);

  useEffect(() => setStaff(!!user && user.role !== "user"), [user]);
  useEffect(() => setTrackLang(lang), [lang]);
  useEffect(() => onShare((what, via) => track("share", { what: SHARE_WHAT[what], via })), []);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      pageView(captureLanding());
    } else pageView();
  }, [path]);

  return null;
}
