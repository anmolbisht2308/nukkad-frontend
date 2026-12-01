"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/components/Auth";
import { useCity } from "@/components/City";
import { api, type ApiError, type Business, type User } from "@/lib/api";
import { kindLabel } from "@/lib/format";
import { toast } from "@/components/ui/Toast";

const KINDS: { id: Business["kind"]; emoji: string }[] = [
  { id: "food_truck", emoji: "🚚" },
  { id: "street_stall", emoji: "🫖" },
  { id: "cafe", emoji: "☕" },
  { id: "restaurant", emoji: "🍛" },
  { id: "bakery", emoji: "🎂" },
  { id: "shop", emoji: "🛍️" },
  { id: "sports_venue", emoji: "🏟️" },
];

const field = "w-full rounded-2xl border-2 border-ink/10 bg-white px-4 py-3 outline-none focus:border-saffron";
const tomorrowIST = () => new Date(Date.now() + 330 * 60_000 + 86_400_000).toISOString().slice(0, 10);

/** Self-serve listing. It goes live after a Nukkad admin checks it. */
export default function ListBusiness() {
  const { user, ready, withLogin, setSession } = useAuth();
  const { city, cities } = useCity();
  const router = useRouter();
  const [kind, setKind] = useState<Business["kind"]>("food_truck");
  const [soon, setSoon] = useState(false);
  const [at, setAt] = useState<[number, number] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const open = cities.filter((c) => c.status !== "coming_soon");

  const locate = () =>
    navigator.geolocation?.getCurrentPosition(
      (p) => {
        setAt([p.coords.longitude, p.coords.latitude]);
        toast.success("Location added", { emoji: "📍" });
      },
      () => toast.error("Couldn't get your location", { description: "You can add it later from your dashboard." }),
      { enableHighAccuracy: true, timeout: 10_000 }
    );

  const submit = async (f: FormData) => {
    const get = (k: string) => String(f.get(k) ?? "").trim() || undefined;
    if (!user?.hasPin && get("pin") !== get("pin2")) return setErr("The two PINs don't match");
    setBusy(true);
    setErr(null);
    try {
      const r = await api<{ business: Business; token: string }>("/api/businesses", {
        body: {
          name: get("name"),
          kind,
          city: get("city") ?? city.slug,
          area: get("area"),
          address: get("address"),
          phone: get("phone"),
          hours: get("hours"),
          tagline: get("tagline"),
          description: get("description"),
          opensOn: soon ? get("opensOn") : undefined,
          ...(at ? { lng: at[0], lat: at[1] } : {}),
          pin: user?.hasPin ? undefined : get("pin"),
        },
      });
      setSession(r.token, { ...(user as User), role: user?.role === "user" ? "merchant" : user!.role, hasPin: true });
      toast.success("Sent for approval", { emoji: "🎉", description: "We check every listing, usually within a day. You'll get a notification when it's live." });
      router.push("/merchant");
    } catch (e) {
      setErr((e as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto max-w-2xl px-5 pb-24 pt-28">
      <p className="text-sm font-semibold uppercase tracking-widest text-saffron-deep">Free for every business</p>
      <h1 className="mt-2 font-display text-4xl font-extrabold tracking-tight sm:text-5xl">List your business on Nukkad</h1>
      <ul className="mt-4 space-y-1.5 text-ink/70">
        <li>✓ A free page people can find, follow and share on WhatsApp</li>
        <li>✓ Post deals as QR coupons and see how many customers walked in</li>
        <li>✓ Food trucks: tell followers where you&apos;re parked tonight</li>
      </ul>

      {ready && !user ? (
        <div className="mt-8 rounded-3xl bg-white p-6 text-center">
          <p className="font-semibold">Log in with the phone number you use for the business.</p>
          <button onClick={() => withLogin()} className="btn-primary mt-4">Log in to start</button>
        </div>
      ) : (
        <form
          className="mt-8 space-y-5 rounded-3xl bg-white p-6"
          onSubmit={(e) => {
            e.preventDefault();
            submit(new FormData(e.currentTarget));
          }}
        >
          <fieldset>
            <legend className="mb-2 text-sm font-semibold">What kind of business?</legend>
            <div className="flex flex-wrap gap-2">
              {KINDS.map((k) => (
                <button
                  key={k.id}
                  type="button"
                  aria-pressed={kind === k.id}
                  onClick={() => setKind(k.id)}
                  className={`rounded-full px-3.5 py-2 text-sm font-semibold transition ${kind === k.id ? "bg-ink text-cream" : "bg-ink/5 text-ink/70 hover:bg-ink/10"}`}
                >
                  {k.emoji} {kindLabel[k.id]}
                </button>
              ))}
            </div>
          </fieldset>

          <label className="block">
            <span className="mb-1 block text-sm font-semibold">Business name</span>
            <input name="name" required minLength={2} maxLength={60} placeholder="e.g. Sharma Ji Momos" className={field} />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-sm font-semibold">City</span>
              <select name="city" defaultValue={city.status === "coming_soon" ? "bareilly" : city.slug} className={field}>
                {open.map((c) => (
                  <option key={c.slug} value={c.slug}>{c.name}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-semibold">Area</span>
              <input name="area" required minLength={2} maxLength={60} placeholder="e.g. Civil Lines" className={field} />
            </label>
          </div>

          <label className="block">
            <span className="mb-1 block text-sm font-semibold">Address <span className="font-normal text-ink/60">(optional for food trucks)</span></span>
            <input name="address" maxLength={160} placeholder="Shop no., street, landmark" className={field} />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-sm font-semibold">Phone for customers <span className="font-normal text-ink/60">(optional)</span></span>
              <input name="phone" inputMode="tel" maxLength={14} placeholder="98765 43210" className={field} />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-semibold">Hours</span>
              <input name="hours" maxLength={60} placeholder="e.g. 5 PM – 11 PM" className={field} />
            </label>
          </div>

          <label className="block">
            <span className="mb-1 block text-sm font-semibold">One line about you</span>
            <input name="tagline" maxLength={90} placeholder="e.g. Twelve kinds of momos, hot off the truck" className={field} />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">More details <span className="font-normal text-ink/60">(optional)</span></span>
            <textarea name="description" maxLength={600} rows={3} placeholder="What you serve, what you're known for" className={field} />
          </label>

          <div className="rounded-2xl bg-cream p-4">
            <label className="flex items-center gap-3 text-sm font-semibold">
              <input type="checkbox" checked={soon} onChange={(e) => setSoon(e.target.checked)} className="h-5 w-5 accent-saffron" />
              We haven&apos;t opened yet
            </label>
            {soon && (
              <label className="mt-3 block">
                <span className="mb-1 block text-sm">Opening day (we show a countdown and remind everyone who taps Notify me)</span>
                <input name="opensOn" type="date" required min={tomorrowIST()} className={field} />
              </label>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={locate} className="rounded-2xl bg-ink/5 px-4 py-3 text-sm font-semibold">📍 {at ? "Location added" : "I'm at the business: use my location"}</button>
            <span className="text-xs text-ink/60">So &ldquo;Open in Maps&rdquo; takes people to the right spot.</span>
          </div>

          {!user?.hasPin && (
            <div className="rounded-2xl border-2 border-dashed border-ink/10 p-4">
              <p className="text-sm font-semibold">Create a PIN for your business account</p>
              <p className="text-xs text-ink/60">You&apos;ll type it after the login code, so nobody else can open your dashboard with just your number.</p>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <input name="pin" type="password" inputMode="numeric" autoComplete="new-password" required pattern="\d{4,6}" minLength={4} maxLength={6} placeholder="4–6 digit PIN" aria-label="PIN" className={field} />
                <input name="pin2" type="password" inputMode="numeric" autoComplete="new-password" required pattern="\d{4,6}" minLength={4} maxLength={6} placeholder="Repeat PIN" aria-label="Repeat PIN" className={field} />
              </div>
            </div>
          )}

          {err && <p role="alert" className="text-sm font-medium text-chili-deep">{err}</p>}
          <button disabled={busy || !ready} className="btn-primary w-full">{busy ? "Sending…" : "Send for approval"}</button>
          <p className="text-center text-xs text-ink/60">Free to list. You pay only when you choose to run paid promotions.</p>
        </form>
      )}
      <p className="mt-6 text-center text-sm text-ink/60">
        Already listed? <Link href="/merchant" className="font-semibold underline underline-offset-4">Open your dashboard</Link>
      </p>
    </main>
  );
}
