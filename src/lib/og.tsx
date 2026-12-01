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
