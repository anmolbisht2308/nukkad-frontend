# Nukkad design system

Nukkad is a city utility people open several times a week: "what's on tonight", "book a turf", "redeem this code".
The interface should feel calm, fast and trustworthy, closer to a well-made transit or banking app than to a
promo site. The brand lives in the saffron accent, the न mark, Bricolage Grotesque page titles, Hindi support and
each business's own emoji, not in gradients and decoration.

Tokens live in `src/app/globals.css` (`@theme`), shared classes in its `@layer components`, React primitives in
`src/components/ui/Primitives.tsx` and icons in `src/components/ui/Icon.tsx`. Use them; don't hardcode colours.

## The street layer (brand moments)

The app screens stay calm and fast; personality lives in a few deliberate places, all drawn from the street
corner itself rather than generic web trends (no gradients, glows, glass or stock imagery):

- **Poster type**: Rozha One (Indian Type Foundry, Latin + Devanagari) for page titles and landing headlines,
  echoing hand-painted shop signs. Never for body text, buttons or labels.
- **Hand-drawn objects** (`ui/Illustrations.tsx`): thela, momos, kulhad, jalebi, cricket ball/set, deal ticket,
  string lights, peg. One sticker style: 3.5px ink outline, flat fills from the `STREET` palette.
- **Landing**: the thela fills up with tonight's city as you scroll (sticky, scroll-linked; static for reduced
  motion), then a live strip, deals pegged on a line (pointing at one pushes the rest back), and full-colour
  chapters: Eat (red #B3271F), Play (turf #2E7D4F), Go out (night #1D2142), For shops (haldi #F2B705).
- **Live strip** (`ui/LiveStrip.tsx`): the saffron marquee, only ever fed by real feed data.
- **Tickets** (`.ticket`, `.ticket-cut`): deals and coupons are drawn as real ticket stubs with notches and a
  perforation.

## Principles

1. **Content first.** Show the thing (the truck, the slot, the code) before any explanation. No marketing heroes
   inside the app; one short title and a one-line description at most.
2. **One accent.** Saffron marks the brand, the current tab, links and focus. Primary actions are ink (near-black).
   Use `btn-accent` at most once per screen, for the single most important conversion (e.g. "Book" on a venue).
3. **Lines, not boxes.** Group with spacing and 1px dividers first; use a bordered `panel` only when a group is a
   distinct object (a booking, a form). Never nest panels. No shadows on in-page surfaces.
4. **Lists over card grids** for anything people scan (deals, events, bookings, fixtures). Card grids only for
   visual browsing (venues, places in a category), and even then: flat, bordered, small media.
5. **Every state is designed:** loading (skeleton shaped like the content), empty (`EmptyState` with a next step),
   error (`ErrorState` with retry), success (toast or inline confirmation that says what happened).
6. **Motion is feedback, not decoration.** 120–200ms colour/opacity transitions; sheets slide; no scroll-triggered
   reveals (`whileInView`), no floating/bobbing/looping animations on content, no hover lifts. Live dots may pulse.
7. **Phones first.** Design at 360px, then enhance. No horizontal page scroll, ever. Tap targets ≥ 40px.
   Rethink layouts per breakpoint (stack, sticky bottom action bar, horizontal scrollers for chips) rather than
   shrinking desktop.

## Tokens

| Role | Token / class | Value |
|---|---|---|
| Page background | `bg-cream` | #FAF8F5 |
| Surface (panels, inputs, sheets) | `bg-surface` | #FFFFFF |
| Sunken / hover / segmented track | `bg-subtle` | #F3F0EA |
| Border, divider | `border-line` | #E7E2D9 |
| Input border, strong divider | `border-line-strong` | #D3CBBE |
| Text primary / secondary / tertiary | `text-ink` / `text-ink-2` / `text-ink-3` | 17:1 / 7.4:1 / 4.7:1 on white |
| Brand accent (fills, indicators) | `bg-accent`, `text-accent` | #FF7A1A (never for body text on white) |
| Accent as text / links | `text-accent-ink`, `.link` | #B8460C |
| Accent tint | `bg-accent-soft` | #FFF1E6 |
| Success / warning / danger / info | `text-success` `bg-success-soft` etc. | semantic only, never decorative |
| Live indicator | `.live-dot`, `bg-live` | #12B76A |

Legacy names (`chili`, `mint`, `sky`, `sun`, `saffron-deep`, `chili-deep`) still resolve but should not appear in
redesigned markup. Replace `text-ink/60` style opacity text with `text-ink-2`/`text-ink-3`.

**Type.** Body 15px (`text-base`), small 13px (`text-sm`), caption 12px (`text-xs`). Section titles 17px semibold
(`.section-title`). Page titles `.page-title` (Bricolage, 26→32px). Only page titles and the landing hero use the
display font. Two weights in normal UI: 400 and 600 (500 for nav/labels). Numbers in stats/prices/tables:
`tabular-nums`.

**Spacing.** 4px grid. Page side padding 16px (phone) / 24px / 32px. Between sections 32–40px (`space-y-8`/`10`).
Inside panels 16px (phone) / 20px. Rows 12px vertical.

**Radius.** `rounded-sm` 6px badges · `rounded-md` 8px buttons, inputs, chips, small tiles · `rounded-lg` 12px panels,
media · `rounded-xl` 16px sheets and dialogs. `rounded-full` only for avatars, dots and the unread count. No
`rounded-2xl`/`3xl` pills on content.

**Shadows.** None on in-page content. `shadow-pop` for menus, popovers, dialogs, sheets, toasts; `shadow-xs` for the
selected segment in a segmented control.

## Components (classes)

- Page frame: `<main className="page">` (or `page-narrow` for forms/reading). It clears the fixed header and the
  phone tab bar. Don't add your own `pt-28`.
- `PageHeader` (eyebrow/breadcrumb, title, description, actions) and `SectionHeader`.
- Buttons: `btn-primary` (ink), `btn-secondary` (outlined), `btn-ghost`, `btn-accent` (once per screen),
  `btn-danger` (outlined red); sizes `btn-sm`, `btn-lg`; icon-only `btn-icon` (always with `aria-label`).
  Full-width on phones for the main action (`w-full sm:w-auto`).
- Forms: `.label`, `.input` (also for `select`/`textarea`), `.hint`, `.field-error`. Labels above fields, hints
  below, errors under the field with `role="alert"`. Group related fields in a `grid sm:grid-cols-2 gap-4`.
- Badges: `badge`, `badge-success|warning|danger|accent|info|dark` for status. Filter chips: `chip` with
  `aria-pressed`. In-page view switching: `Segmented` (roving keyboard focus) or `.segmented` with `aria-selected`.
- Lists: `.row` (flex, divider below). Tables: `.data-table` inside `overflow-x-auto` with sticky first column when
  wide; on phones prefer a stacked list if a table would need horizontal scrolling for primary info.
- Stats: `.stat-value` + `.stat-label`, laid out in a single bordered strip with dividers
  (`grid divide-x divide-line`), not a grid of big cards.
- Business identity: `BizAvatar` (photo, or the business emoji on a 12% tint of its theme colour). Theme gradients
  are not used as backgrounds any more.
- Icons: `<Icon name="…" />` from `ui/Icon.tsx`, 16–18px inline, 20–22px in nav. Emoji are content (a business,
  a sport, an event kind), never UI chrome: no emoji in buttons, headings, section titles or labels.
- `Meta` for "icon + value" lines (area, time), `Stars` for ratings.
- Overlays: dialogs/sheets `rounded-xl bg-surface shadow-pop`, bottom sheet on phones, centered ≤ 28rem on ≥ sm.
  Backdrop `bg-ink/40`. Focus trapped (see `ui/overlay.ts`), Esc closes.

## Writing

Sentence case everywhere. Buttons say what happens ("Claim deal", "Book 7–8 PM", "Send for approval").
Short helper text in plain words; Hindi labels come from `components/Lang.tsx`.
