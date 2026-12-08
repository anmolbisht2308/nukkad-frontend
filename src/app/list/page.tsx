"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { useAuth } from "@/components/Auth";
import { useCity } from "@/components/City";
import { api, type ApiError, type Business, type User } from "@/lib/api";
import { kindLabel } from "@/lib/format";
import { MERCHANT_PRICE } from "@/lib/site";
import { track } from "@/lib/track";
import { toast } from "@/components/ui/Toast";
import { Icon } from "@/components/ui/Icon";
import { PageHeader } from "@/components/ui/Primitives";

const KINDS: { id: Business["kind"]; emoji: string }[] = [
  { id: "food_truck", emoji: "🚚" },
  { id: "street_stall", emoji: "🫖" },
  { id: "cafe", emoji: "☕" },
  { id: "restaurant", emoji: "🍛" },
  { id: "bakery", emoji: "🎂" },
  { id: "shop", emoji: "🛍️" },
  { id: "sports_venue", emoji: "🏟️" },
];

const tomorrowIST = () => new Date(Date.now() + 330 * 60_000 + 86_400_000).toISOString().slice(0, 10);

type Field = "name" | "area" | "opensOn" | "pin" | "pin2";
type Errors = Partial<Record<Field, string>>;

/** One group of the form: a heading on the left on wide screens, fields on the right. */
function Group({ title, hint, children, id }: { title: string; hint?: string; children: ReactNode; id: string }) {
  return (
    <section aria-labelledby={id} className="grid gap-4 border-t border-line py-7 first:border-t-0 first:pt-0">
      <div>
        <h2 id={id} className="section-title">{title}</h2>
        {hint && <p className="section-desc">{hint}</p>}
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function Optional() {
  return <span className="font-normal text-ink-3"> (optional)</span>;
}

/** Self-serve listing. It goes live after a Nukkad admin checks it. */
export default function ListBusiness() {
  const { user, ready, withLogin, setSession } = useAuth();
  const { city, cities } = useCity();
  const router = useRouter();
  const [kind, setKind] = useState<Business["kind"]>("food_truck");
  const started = useRef(false);
  const [soon, setSoon] = useState(false);
  const [at, setAt] = useState<[number, number] | null>(null);
  const [locating, setLocating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const formRef = useRef<HTMLFormElement>(null);
  const open = cities.filter((c) => c.status !== "coming_soon");
  const needsPin = !user?.hasPin;

  const locate = () => {
    if (!navigator.geolocation) return toast.error("Couldn't get your location", { description: "You can add it later from your dashboard." });
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setAt([p.coords.longitude, p.coords.latitude]);
        setLocating(false);
        toast.success("Location added", { emoji: "📍" });
      },
      () => {
        setLocating(false);
        toast.error("Couldn't get your location", { description: "You can add it later from your dashboard." });
      },
      { enableHighAccuracy: true, timeout: 10_000 }
    );
  };

  const validate = (f: FormData): Errors => {
    const get = (k: string) => String(f.get(k) ?? "").trim();
    const e: Errors = {};
    if (get("name").length < 2) e.name = "Enter your business name (at least 2 letters).";
    if (get("area").length < 2) e.area = "Enter the area, so people nearby can find you.";
    if (soon && !get("opensOn")) e.opensOn = "Pick the day you open.";
    else if (soon && get("opensOn") < tomorrowIST()) e.opensOn = "The opening day has to be tomorrow or later.";
    if (needsPin) {
      if (!/^\d{4,6}$/.test(get("pin"))) e.pin = "Use 4 to 6 digits.";
      else if (get("pin") !== get("pin2")) e.pin2 = "The two PINs don't match";
    }
    return e;
  };

  /** Clears a field's error as soon as the owner edits it. */
  const clear = (k: Field) => () => errors[k] && setErrors((e) => ({ ...e, [k]: undefined }));

  const submit = async (f: FormData) => {
    const get = (k: string) => String(f.get(k) ?? "").trim() || undefined;
    const e = validate(f);
    setErrors(e);
    const first = (Object.keys(e) as Field[])[0];
    if (first) {
      formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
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
    } catch (x) {
      setErr((x as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  /** Props that wire an input to its error message. */
  const errProps = (k: Field) => ({ "aria-invalid": errors[k] ? true : undefined, "aria-describedby": errors[k] ? `${k}-err` : undefined, onInput: clear(k) });
  const errLine = (k: Field) => errors[k] && <p id={`${k}-err`} role="alert" className="field-error">{errors[k]}</p>;

  return (
    <main className="page-narrow">
      <PageHeader eyebrow="Free for every business" title="List your business on Nukkad" description="Takes about two minutes. Your page goes live after a quick check." />
      <ul className="mt-5 space-y-2 text-sm text-ink-2">
        {[
          "A page people can find, follow and share on WhatsApp",
          "Post deals as QR coupons and see how many customers walked in",
          "Food trucks: tell followers where you're parked tonight",
        ].map((t) => (
          <li key={t} className="flex gap-2.5">
            <Icon name="check" size={16} strokeWidth={2.25} className="mt-0.5 text-success" />
            {t}
          </li>
        ))}
      </ul>

      {!ready ? (
        <div aria-hidden className="mt-8 space-y-4">
          <div className="skeleton h-6 w-48" />
          <div className="skeleton h-24 w-full rounded-lg" />
          <div className="skeleton h-11 w-full" />
          <div className="skeleton h-11 w-full" />
        </div>
      ) : !user ? (
        <div className="panel mt-8 flex flex-col items-start gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold text-ink">Log in to start</p>
            <p className="text-sm text-ink-2">Use the phone number you use for the business.</p>
          </div>
          <button onClick={() => withLogin(undefined, "list")} className="btn-primary w-full sm:w-auto">Log in to start</button>
        </div>
      ) : (
        <form
          ref={formRef}
          noValidate
          className="panel mt-8 p-4 sm:p-6"
          // counted once, on the first field touched; only the business type, never what is typed
          onFocusCapture={() => {
            if (started.current) return;
            started.current = true;
            track("list_start", { kind });
          }}
          onSubmit={(e) => {
            e.preventDefault();
            submit(new FormData(e.currentTarget));
          }}
        >
          <Group id="g-kind" title="Business type">
            <fieldset>
              <legend className="sr-only">What kind of business?</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {KINDS.map((k) => {
                  const on = kind === k.id;
                  return (
                    <button
                      key={k.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setKind(k.id)}
                      className={`flex min-h-12 items-center gap-2.5 rounded-md border px-3 text-left text-sm font-medium transition-colors ${on ? "border-ink bg-subtle font-semibold text-ink shadow-[inset_0_0_0_1px_var(--color-ink)]" : "border-line bg-surface text-ink-2 hover:border-line-strong hover:text-ink"}`}
                    >
                      <span aria-hidden className="text-lg leading-none">{k.emoji}</span>
                      <span className="min-w-0 flex-1">{kindLabel[k.id]}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          </Group>

          <Group id="g-details" title="Details" hint="What people see on your page.">
            <div>
              <label htmlFor="f-name" className="label">Business name</label>
              <input id="f-name" name="name" required minLength={2} maxLength={60} placeholder="e.g. Sharma Ji Momos" className="input" {...errProps("name")} />
              {errLine("name")}
            </div>
            <div>
              <label htmlFor="f-tagline" className="label">One line about you<Optional /></label>
              <input id="f-tagline" name="tagline" maxLength={90} placeholder="e.g. Twelve kinds of momos, hot off the truck" className="input" />
            </div>
            <div>
              <label htmlFor="f-desc" className="label">More details<Optional /></label>
              <textarea id="f-desc" name="description" maxLength={600} rows={3} placeholder="What you serve, what you're known for" className="input" />
            </div>
          </Group>

          <Group id="g-location" title="Location">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="f-city" className="label">City</label>
                <select id="f-city" name="city" defaultValue={city.status === "coming_soon" ? "bareilly" : city.slug} className="input">
                  {open.map((c) => (
                    <option key={c.slug} value={c.slug}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="f-area" className="label">Area</label>
                <input id="f-area" name="area" required minLength={2} maxLength={60} placeholder="e.g. Civil Lines" className="input" {...errProps("area")} />
                {errLine("area")}
              </div>
            </div>
            <div>
              <label htmlFor="f-address" className="label">Address<Optional /></label>
              <input id="f-address" name="address" maxLength={160} placeholder="Shop no., street, landmark" className="input" />
              <p className="hint">Food trucks can leave this empty and go live from the dashboard each evening.</p>
            </div>
            <div>
              <button type="button" onClick={locate} disabled={locating} className="btn-secondary w-full sm:w-auto">
                <Icon name={at ? "check" : "navigation"} size={16} className={at ? "text-success" : undefined} />
                {at ? "Location added" : locating ? "Finding you…" : "Use my current location"}
              </button>
              <p className="hint">Tap this while you&apos;re at the business, so &ldquo;Open in Maps&rdquo; takes people to the right spot.</p>
            </div>
          </Group>

          <Group id="g-opening" title="Opening">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="f-hours" className="label">Hours<Optional /></label>
                <input id="f-hours" name="hours" maxLength={60} placeholder="e.g. 5 PM – 11 PM" className="input" />
              </div>
              <div>
                <label htmlFor="f-phone" className="label">Phone for customers<Optional /></label>
                <input id="f-phone" name="phone" type="tel" inputMode="tel" maxLength={14} placeholder="98765 43210" className="input" />
              </div>
            </div>
            <div>
              <label className="flex min-h-10 items-center gap-3 text-sm font-medium text-ink">
                <input type="checkbox" checked={soon} onChange={(e) => setSoon(e.target.checked)} className="size-5 accent-ink" />
                We haven&apos;t opened yet
              </label>
              {soon && (
                <div className="mt-3 border-l-2 border-line pl-4">
                  <label htmlFor="f-opens" className="label">Opening day</label>
                  <input id="f-opens" name="opensOn" type="date" required min={tomorrowIST()} className="input sm:max-w-xs" {...errProps("opensOn")} />
                  {errLine("opensOn") || <p className="hint">We show a countdown and remind everyone who taps Notify me.</p>}
                </div>
              )}
            </div>
          </Group>

          {needsPin && (
            <Group id="g-pin" title="Account PIN" hint="You'll type it after the login code, so nobody else can open your dashboard with just your number.">
              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                <div>
                  <label htmlFor="f-pin" className="label">PIN</label>
                  <input id="f-pin" name="pin" type="password" inputMode="numeric" autoComplete="new-password" required pattern="\d{4,6}" minLength={4} maxLength={6} placeholder="4–6 digits" aria-label="PIN" className="input tracking-widest" {...errProps("pin")} />
                  {errLine("pin")}
                </div>
                <div>
                  <label htmlFor="f-pin2" className="label">Repeat PIN</label>
                  <input id="f-pin2" name="pin2" type="password" inputMode="numeric" autoComplete="new-password" required pattern="\d{4,6}" minLength={4} maxLength={6} placeholder="Repeat PIN" aria-label="Repeat PIN" className="input tracking-widest" {...errProps("pin2")} />
                  {errLine("pin2")}
                </div>
              </div>
              <p className="hint -mt-2">Avoid easy ones like 1234 or 0000.</p>
            </Group>
          )}

          <div className="border-t border-line pt-6">
            {err && (
              <p role="alert" className="mb-4 flex items-start gap-2 rounded-md border border-danger/20 bg-danger-soft px-3 py-2.5 text-sm font-medium text-danger">
                <Icon name="alert" size={16} className="mt-0.5" />
                {err}
              </p>
            )}
            <button disabled={busy} className="btn-primary btn-lg w-full">{busy ? "Sending…" : "Send for approval"}</button>
            <p className="mt-3 text-center text-xs text-ink-3">{MERCHANT_PRICE.line} We check every listing, usually within a day.</p>
          </div>
        </form>
      )}
      <p className="mt-6 text-center text-sm text-ink-2">
        Already listed? <Link href="/merchant" className="link">Open your dashboard</Link>
      </p>
    </main>
  );
}
