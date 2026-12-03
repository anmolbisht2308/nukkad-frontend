/* Hand-drawn street objects in one sticker style: thick ink outline, flat fills, no gradients.
   They're the brand's "things from the corner" (a thela, momos, kulhad chai, a cricket ball, a deal ticket),
   used on the landing page and as quiet spot illustrations inside the app. Decorative: aria-hidden. */
import type { SVGProps } from "react";

export const STREET = {
  ink: "#17140f",
  cream: "#faf8f5",
  paper: "#fff3e2",
  saffron: "#ff7a1a",
  haldi: "#f2b705",
  chili: "#d6332a",
  turf: "#2e7d4f",
  clay: "#c2693d",
  chai: "#8a4b2a",
  steel: "#cfd4da",
  wood: "#b5713a",
  night: "#1d2142",
} as const;

type P = SVGProps<SVGSVGElement>;
const line = { stroke: STREET.ink, strokeWidth: 3.5, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };

/** The thela: a street cart with a striped umbrella. Things land on its counter (y ≈ 176 in its 360×300 box). */
export function Thela(props: P) {
  const xs = [40, 87, 133, 180, 227, 273, 320];
  return (
    <svg viewBox="0 0 360 300" aria-hidden {...props}>
      {/* umbrella pole */}
      <rect x="176" y="70" width="8" height="110" fill={STREET.ink} />
      {/* striped umbrella */}
      {xs.slice(0, -1).map((x, i) => (
        <path key={x} d={`M180 28 L${x} 96 Q${(x + xs[i + 1]) / 2} 108 ${xs[i + 1]} 96 Z`} fill={i % 2 ? STREET.cream : STREET.saffron} {...line} />
      ))}
      <circle cx="180" cy="26" r="6" fill={STREET.haldi} {...line} />
      {/* handle */}
      <path d="M300 196 L346 186" {...line} strokeWidth={6} />
      <path d="M300 196 L346 186" stroke={STREET.wood} strokeWidth={2.5} strokeLinecap="round" />
      {/* counter rim + body */}
      <rect x="56" y="186" width="248" height="68" rx="6" fill={STREET.wood} {...line} />
      <path d="M60 208 H300 M60 231 H300" stroke={STREET.ink} strokeWidth={2} opacity={0.35} />
      <rect x="46" y="174" width="268" height="16" rx="4" fill={STREET.haldi} {...line} />
      {/* signboard */}
      <rect x="112" y="198" width="136" height="40" rx="4" fill={STREET.paper} {...line} />
      <text x="180" y="227" textAnchor="middle" fontSize="25" fill={STREET.chili} style={{ fontFamily: "var(--nf-display), serif" }}>
        नुक्कड़
      </text>
      {/* wheels */}
      {[96, 264].map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy="262" r="27" fill={STREET.ink} />
          <circle cx={cx} cy="262" r="19" fill="none" stroke={STREET.cream} strokeWidth={2} opacity={0.5} />
          <path d={`M${cx - 19} 262 H${cx + 19} M${cx} 243 V281 M${cx - 13} 249 L${cx + 13} 275 M${cx + 13} 249 L${cx - 13} 275`} stroke={STREET.cream} strokeWidth={1.5} opacity={0.5} />
          <circle cx={cx} cy="262" r="6" fill={STREET.haldi} {...line} strokeWidth={2.5} />
        </g>
      ))}
    </svg>
  );
}

/** Three momos on a steel plate. */
export function Momos(props: P) {
  const momo = (x: number, y: number, s = 1) => (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-22 0 Q-24 -30 0 -32 Q24 -30 22 0 Z" fill={STREET.paper} {...line} />
      <path d="M-8 -30 Q-6 -16 -10 -4 M0 -32 Q2 -18 0 -4 M8 -30 Q6 -16 10 -4" stroke={STREET.ink} strokeWidth={2} fill="none" strokeLinecap="round" opacity={0.6} />
      <circle cx="0" cy="-33" r="4" fill={STREET.paper} {...line} strokeWidth={2.5} />
    </g>
  );
  return (
    <svg viewBox="0 0 130 84" aria-hidden {...props}>
      <ellipse cx="65" cy="68" rx="60" ry="13" fill={STREET.steel} {...line} />
      <ellipse cx="65" cy="65" rx="44" ry="7" fill="none" stroke={STREET.ink} strokeWidth={2} opacity={0.25} />
      {momo(40, 66, 0.95)}
      {momo(90, 66, 0.95)}
      {momo(65, 60)}
    </svg>
  );
}

/** A clay kulhad of chai with steam. */
export function Kulhad(props: P) {
  return (
    <svg viewBox="0 0 76 96" aria-hidden {...props}>
      <path d="M26 18 q-6 -7 0 -12 q6 -5 0 -10" transform="translate(4 8)" fill="none" stroke={STREET.ink} strokeWidth={2.5} strokeLinecap="round" opacity={0.55} />
      <path d="M26 18 q-6 -7 0 -12 q6 -5 0 -10" transform="translate(22 6)" fill="none" stroke={STREET.ink} strokeWidth={2.5} strokeLinecap="round" opacity={0.55} />
      <path d="M8 34 L68 34 L58 88 Q38 95 18 88 Z" fill={STREET.clay} {...line} />
      <ellipse cx="38" cy="34" rx="30" ry="8" fill={STREET.chai} {...line} />
      <path d="M16 60 Q38 66 60 60" stroke={STREET.ink} strokeWidth={2} fill="none" opacity={0.3} />
    </svg>
  );
}

/** A red leather cricket ball with its seam. */
export function CricketBall(props: P) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden {...props}>
      <circle cx="32" cy="32" r="27" fill={STREET.chili} {...line} />
      <path d="M14 13 Q32 32 14 51 M50 13 Q32 32 50 51" fill="none" stroke={STREET.paper} strokeWidth={2.5} strokeLinecap="round" />
      <path d="M17 19 l4 -2 M20 25 l4 -1 M21 32 h4 M20 39 l4 1 M17 45 l4 2 M47 19 l-4 -2 M44 25 l-4 -1 M43 32 h-4 M44 39 l-4 1 M47 45 l-4 2" stroke={STREET.paper} strokeWidth={1.6} strokeLinecap="round" />
    </svg>
  );
}

/** A deal ticket with notches and a perforation. */
export function TicketArt({ label = "DEAL", ...props }: P & { label?: string }) {
  return (
    <svg viewBox="0 0 128 68" aria-hidden {...props}>
      <path d="M8 6 H120 a4 4 0 0 1 4 4 V26 a8 8 0 0 0 0 16 V58 a4 4 0 0 1 -4 4 H8 a4 4 0 0 1 -4 -4 V42 a8 8 0 0 0 0 -16 V10 a4 4 0 0 1 4 -4 Z" fill={STREET.haldi} {...line} />
      <path d="M40 12 V56" stroke={STREET.ink} strokeWidth={2} strokeDasharray="4 4" />
      <text x="22" y="44" textAnchor="middle" fontSize="26" fill={STREET.ink} style={{ fontFamily: "var(--nf-display), serif" }}>
        ₹
      </text>
      <text x="82" y="42" textAnchor="middle" fontSize="17" letterSpacing="2" fill={STREET.ink} style={{ fontFamily: "var(--nf-body), sans-serif", fontWeight: 800 }}>
        {label}
      </text>
    </svg>
  );
}

/** A jalebi spiral. */
export function Jalebi(props: P) {
  const d = "M40 40 m-3 0 a3 3 0 1 1 6 0 a7 7 0 1 1 -14 0 a11 11 0 1 1 22 0 a15 15 0 1 1 -30 0 a19 19 0 1 1 38 0";
  return (
    <svg viewBox="0 0 80 80" aria-hidden {...props}>
      <path d={d} fill="none" stroke={STREET.ink} strokeWidth={12} strokeLinecap="round" />
      <path d={d} fill="none" stroke={STREET.saffron} strokeWidth={6.5} strokeLinecap="round" />
    </svg>
  );
}

/** Bat, ball and stumps for the Play chapter. */
export function CricketSet(props: P) {
  return (
    <svg viewBox="0 0 240 220" aria-hidden {...props}>
      {/* stumps */}
      {[150, 172, 194].map((x) => (
        <rect key={x} x={x} y="70" width="12" height="130" rx="3" fill={STREET.paper} {...line} />
      ))}
      <rect x="146" y="62" width="30" height="8" rx="3" fill={STREET.haldi} {...line} strokeWidth={2.5} />
      <rect x="180" y="62" width="30" height="8" rx="3" fill={STREET.haldi} {...line} strokeWidth={2.5} />
      {/* bat */}
      <g transform="rotate(-28 70 120)">
        <rect x="62" y="22" width="16" height="62" rx="6" fill={STREET.ink} />
        <path d="M66 30 h8 M66 40 h8 M66 50 h8 M66 60 h8 M66 70 h8" stroke={STREET.cream} strokeWidth={2} opacity={0.5} />
        <rect x="48" y="80" width="44" height="120" rx="12" fill={STREET.paper} {...line} />
        <path d="M70 92 V188" stroke={STREET.ink} strokeWidth={2} opacity={0.3} />
      </g>
      <g transform="translate(96 168)">
        <circle r="16" fill={STREET.chili} {...line} />
        <path d="M-8 -12 Q0 0 -8 12 M8 -12 Q0 0 8 12" fill="none" stroke={STREET.paper} strokeWidth={2} />
      </g>
      <path d="M10 206 H230" {...line} />
    </svg>
  );
}

/** A string of bulbs, for nights out. */
export function StringLights({ bulbs = 9, ...props }: P & { bulbs?: number }) {
  const pts = Array.from({ length: bulbs }, (_, i) => {
    const t = (i + 0.5) / bulbs;
    const x = 10 + t * 380;
    const y = 18 + Math.sin(Math.PI * t) * 46;
    return { x, y };
  });
  const colours = [STREET.saffron, STREET.haldi, STREET.paper, STREET.chili];
  return (
    <svg viewBox="0 0 400 110" aria-hidden {...props}>
      <path d="M0 14 Q200 112 400 14" fill="none" stroke={STREET.paper} strokeWidth={2} opacity={0.7} />
      {pts.map((p, i) => (
        <g key={i} transform={`translate(${p.x} ${p.y})`}>
          <rect x="-3.5" y="0" width="7" height="7" fill={STREET.steel} stroke={STREET.ink} strokeWidth={1.5} />
          <path d="M0 6 C-10 10 -9 28 0 30 C9 28 10 10 0 6 Z" fill={colours[i % colours.length]} stroke={STREET.ink} strokeWidth={2} />
        </g>
      ))}
    </svg>
  );
}

/** A clothes-peg, for tickets hanging on the line. */
export function Peg(props: P) {
  return (
    <svg viewBox="0 0 16 34" aria-hidden {...props}>
      <rect x="3" y="1.5" width="10" height="31" rx="2" fill={STREET.wood} stroke={STREET.ink} strokeWidth={2} />
      <path d="M8 3 V31" stroke={STREET.ink} strokeWidth={1.5} />
      <circle cx="8" cy="12" r="2.2" fill={STREET.steel} stroke={STREET.ink} strokeWidth={1.2} />
    </svg>
  );
}
