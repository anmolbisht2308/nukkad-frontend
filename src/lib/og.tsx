/* Shared pieces for generated images (icons, share previews). Server-only. */

async function googleFont(query: string) {
  try {
    const css = await fetch(`https://fonts.googleapis.com/css2?${query}`, { headers: { "user-agent": "Mozilla/5.0" } }).then((r) => r.text());
    const url = /src: url\((.+?)\) format\('(?:truetype|opentype)'\)/.exec(css)?.[1];
    return url ? await fetch(url).then((r) => r.arrayBuffer()) : null;
  } catch {
    return null;
  }
}

let deva: Promise<ArrayBuffer | null> | null = null;
/** Mukta Bold, only the glyph for "न" (the logo). Falls back to a Latin "N" if Google Fonts can't be reached. */
export function logoFont() {
  deva ??= googleFont("family=Mukta:wght@800&text=%E0%A4%A8");
  return deva;
}

let display: Promise<ArrayBuffer | null> | null = null;
/** The brand's display face for share cards: Bricolage Grotesque ExtraBold. */
export async function ogFonts() {
  display ??= googleFont("family=Bricolage+Grotesque:wght@800");
  const [logo, head] = await Promise.all([logoFont(), display]);
  const fonts: { name: string; data: ArrayBuffer; weight: 800 }[] = [];
  if (logo) fonts.push({ name: "Mukta", data: logo, weight: 800 });
  if (head) fonts.push({ name: "Bricolage", data: head, weight: 800 });
  return { fonts: fonts.length ? fonts : undefined, logo: !!logo, head: !!head };
}

export function LogoMark({ size, font }: { size: number; font: boolean }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(135deg, #FF7A1A, #FF2E63)",
        color: "white",
        fontSize: size * 0.62,
        fontWeight: 800,
        fontFamily: font ? "Mukta" : "sans-serif",
        lineHeight: 1,
        paddingBottom: font ? size * 0.06 : 0,
      }}
    >
      {font ? "न" : "N"}
    </div>
  );
}

type Fonts = Awaited<ReturnType<typeof ogFonts>>;

/**
 * The shared layout for page share cards (venue, event, tournament, category, list):
 * logo + eyebrow on top, a big emoji and title in the middle, an optional dark badge and a footer line.
 * Same look as the business card in app/b/[slug]/opengraph-image.tsx.
 */
export function ShareCard({
  f,
  theme,
  eyebrow,
  emoji,
  title,
  subtitle,
  badge,
  footer,
}: {
  f: Fonts;
  theme: { from: string; to: string };
  eyebrow: string;
  emoji: string;
  title: string;
  subtitle?: string;
  badge?: string | null;
  footer?: string;
}) {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 64, background: `linear-gradient(135deg, ${theme.from}, ${theme.to})`, color: "white" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 30, fontWeight: 700 }}>
        <div style={{ width: 56, height: 56, display: "flex", borderRadius: 16, overflow: "hidden", boxShadow: "0 6px 20px rgba(0,0,0,0.25)" }}>
          <LogoMark size={56} font={f.logo} />
        </div>
        {eyebrow.slice(0, 60)}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 48 }}>
        <div style={{ width: 200, height: 200, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 120, borderRadius: 48, background: "rgba(255,255,255,0.2)" }}>{emoji}</div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
          <span style={{ fontSize: title.length > 40 ? 64 : title.length > 22 ? 76 : 100, fontWeight: 800, fontFamily: "Bricolage", lineHeight: 1, letterSpacing: -3 }}>{title.slice(0, 70)}</span>
          {subtitle && <span style={{ marginTop: 18, fontSize: 36, opacity: 0.9 }}>{subtitle.slice(0, 70)}</span>}
        </div>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 30 }}>
        {badge ? <span style={{ padding: "12px 26px", borderRadius: 999, background: "rgba(11,11,15,0.78)", fontWeight: 700 }}>{badge.slice(0, 60)}</span> : <span />}
        {footer ? <span style={{ opacity: 0.85 }}>{footer.slice(0, 50)}</span> : <span />}
      </div>
    </div>
  );
}

/** "Sat 13 Dec, 7:00 pm" in IST. Absolute on purpose: share cards are cached, so never "Today". */
export const cardDate = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" });

export const SAFFRON = { from: "#FF7A1A", to: "#FF2E63" };
