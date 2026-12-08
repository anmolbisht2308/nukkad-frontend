"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { api, ApiError, getToken, setToken, type User } from "@/lib/api";
import { getAcq, track, type GateAction } from "@/lib/track";
import { toast } from "@/components/ui/Toast";
import { ModalEffects, useFocusTrap } from "@/components/ui/overlay";
import { Icon } from "@/components/ui/Icon";

type Ctx = {
  user: User | null;
  ready: boolean;
  /** Runs `then` right away if logged in, otherwise after a successful login. `action` names what the login unlocks (counted). */
  withLogin: (then?: () => void, action?: GateAction) => void;
  logout: () => void;
  /** Store a new token and user, e.g. after listing a business turns the account into a business account. */
  setSession: (token: string, user: User) => void;
  /** Replace the user after a profile change (same token), e.g. a contact phone added. */
  updateUser: (user: User) => void;
};

const AuthCtx = createContext<Ctx | null>(null);
export const useAuth = () => useContext(AuthCtx)!;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  const pending = useRef<(() => void) | undefined>(undefined);

  useEffect(() => {
    const check = getToken()
      ? api<{ user: User; token?: string }>("/api/auth/me")
          .then((r) => {
            if (r.token) setToken(r.token); // the account's role changed since this token was issued
            setUser(r.user);
          })
          .catch((e) => {
            if ((e as ApiError).status === 401) setToken(null);
          })
      : Promise.resolve();
    check.finally(() => setReady(true));
  }, []);

  const withLogin = useCallback(
    (then?: () => void, action?: GateAction) => {
      if (user) return then?.();
      if (action) track("gate_shown", { action });
      pending.current = then;
      setOpen(true);
    },
    [user]
  );

  const logout = () => {
    setToken(null);
    setUser(null);
  };

  const setSession = useCallback((token: string, u: User) => {
    setToken(token);
    setUser(u);
  }, []);

  return (
    <AuthCtx.Provider value={{ user, ready, withLogin, logout, setSession, updateUser: setUser }}>
      {children}
      <LoginSheet
        open={open}
        onClose={() => setOpen(false)}
        onDone={(u) => {
          setUser(u);
          setOpen(false);
          const fn = pending.current;
          pending.current = undefined;
          // let state settle so the callback sees the logged-in token
          setTimeout(() => fn?.(), 50);
        }}
      />
    </AuthCtx.Provider>
  );
}

function LoginSheet({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: (u: User) => void }) {
  return <AnimatePresence>{open && <LoginForm onClose={onClose} onDone={onDone} />}</AnimatePresence>;
}

/* ── Login methods ──
   The API says which ways to log in are on: GET /api/auth/config → { otp, otpDemo, google, googleClientId }.
   An older API without that endpoint gets today's behaviour: phone + code only. */
type AuthConfig = { otp: boolean; otpDemo?: boolean; google: boolean; googleClientId?: string };
const LEGACY: AuthConfig = { otp: true, google: false };
let configP: Promise<AuthConfig> | null = null;
function loadConfig() {
  configP ??= api<Partial<AuthConfig>>("/api/auth/config", { auth: false })
    .then((c) => ({ otp: c.otp !== false, otpDemo: !!c.otpDemo, google: !!c.google, googleClientId: c.googleClientId || process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID }))
    .catch((e) => {
      // only a network failure is worth retrying next time; a 404 means an older API
      if (!(e instanceof ApiError)) configP = null;
      return LEGACY;
    });
  return configP;
}

type GoogleId = {
  accounts: {
    id: {
      initialize: (o: { client_id: string; callback: (r: { credential: string }) => void; ux_mode?: "popup"; use_fedcm_for_button?: boolean; context?: string }) => void;
      renderButton: (el: HTMLElement, o: Record<string, unknown>) => void;
    };
  };
};
let gisP: Promise<GoogleId> | null = null;
/** Google Identity Services, loaded only when the login sheet actually shows the Google button. Free, no SDK in our bundle. */
function loadGis(): Promise<GoogleId> {
  const w = window as unknown as { google?: GoogleId };
  if (w.google?.accounts?.id) return Promise.resolve(w.google);
  gisP ??= new Promise<GoogleId>((resolve, reject) => {
    const el = document.createElement("script");
    el.src = "https://accounts.google.com/gsi/client";
    el.async = true;
    el.onload = () => (w.google?.accounts?.id ? resolve(w.google) : reject(new Error("Google sign-in failed to load")));
    el.onerror = () => {
      gisP = null;
      reject(new Error("Google sign-in failed to load"));
    };
    document.head.appendChild(el);
  });
  return gisP;
}

/** Google's own "Continue with Google" button (their branding rules want their button, not ours). */
function GoogleButton({ clientId, onCredential }: { clientId: string; onCredential: (credential: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const handler = useRef(onCredential);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    handler.current = onCredential;
  });
  useEffect(() => {
    let alive = true;
    loadGis()
      .then((g) => {
        if (!alive || !box.current) return;
        g.accounts.id.initialize({ client_id: clientId, callback: (r) => handler.current(r.credential), ux_mode: "popup", use_fedcm_for_button: true, context: "signin" });
        g.accounts.id.renderButton(box.current, { type: "standard", theme: "outline", size: "large", text: "continue_with", shape: "rectangular", logo_alignment: "center", width: Math.min(400, box.current.offsetWidth || 320) });
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [clientId]);
  if (failed) return <p className="rounded-md bg-subtle px-3 py-2.5 text-sm text-ink-2">Google sign-in couldn&apos;t load. Check your connection and try again.</p>;
  return <div ref={box} className="flex min-h-11 w-full justify-center" aria-label="Continue with Google" />;
}

/** DPDP notice: shown under every way to log in. */
function Consent({ onNavigate }: { onNavigate: () => void }) {
  return (
    <p className="text-center text-xs text-ink-3">
      By continuing you agree to the{" "}
      <Link href="/terms" onClick={onNavigate} className="underline underline-offset-2 hover:text-ink">
        Terms
      </Link>{" "}
      and{" "}
      <Link href="/privacy" onClick={onNavigate} className="underline underline-offset-2 hover:text-ink">
        Privacy Policy
      </Link>
      .
    </p>
  );
}

const isPhone = () => typeof window !== "undefined" && window.matchMedia("(max-width: 639.98px)").matches;

/** Mounted fresh each time the sheet opens, so its state starts clean. */
function LoginForm({ onClose, onDone }: { onClose: () => void; onDone: (u: User) => void }) {
  const [step, setStep] = useState<"phone" | "code" | "pin">("phone");
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [pin, setPin] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [cfg, setCfg] = useState<AuthConfig | null>(null);
  // set when Google sign-in reached a business account that also needs its PIN
  const [googleCred, setGoogleCred] = useState<string | null>(null);
  const [gErr, setGErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [sheet] = useState(isPhone);
  const trap = useFocusTrap<HTMLDivElement>();
  const id = useId();

  useEffect(() => {
    let alive = true;
    loadConfig().then((c) => alive && setCfg(c));
    return () => {
      alive = false;
    };
  }, []);
  const otpOn = cfg?.otp ?? true; // until the config arrives, show today's phone login
  const googleOn = !!cfg?.google && !!cfg.googleClientId;

  const finish = (r: { token: string; user: User }) => {
    setToken(r.token);
    onDone(r.user);
    toast.success(r.user.name ? `Welcome, ${r.user.name.split(" ")[0]}!` : "You're logged in", { emoji: "👋", duration: 2400 });
  };

  const google = async (credential: string, withPin?: string) => {
    const fail = withPin ? setErr : setGErr;
    setBusy(true);
    setErr(null);
    setGErr(null);
    try {
      finish(await api<{ token: string; user: User }>("/api/auth/google", { body: { credential, pin: withPin || undefined, acq: getAcq() }, auth: false }));
    } catch (e) {
      const x = e as ApiError;
      if (x.code === "pin_required" && !withPin) {
        setGoogleCred(credential);
        setStep("pin");
        return;
      }
      if (x.code === "pin_required") setPin("");
      fail(x.message);
    } finally {
      setBusy(false);
    }
  };

  const send = async () => {
    setBusy(true);
    setErr(null);
    try {
      const r = await api<{ devCode?: string }>("/api/auth/otp", { body: { phone }, auth: false });
      setDevCode(r.devCode ?? null);
      setStep("code");
    } catch (e) {
      const x = e as ApiError;
      // phone login was switched off on the API: hide the form and point to Google if it's there
      if (x.code === "otp_off") {
        setCfg((c) => ({ ...(c ?? LEGACY), otp: false }));
        setGErr(googleOn ? "Phone login isn't available right now. Continue with Google instead." : null);
        return;
      }
      setErr(x.message);
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    if (step === "pin" && googleCred) return google(googleCred, pin);
    setBusy(true);
    setErr(null);
    try {
      finish(await api<{ token: string; user: User }>("/api/auth/verify", { body: { phone, code, name: name || undefined, pin: step === "pin" ? pin : undefined, acq: getAcq() }, auth: false }));
    } catch (e) {
      const x = e as ApiError;
      // business and staff accounts confirm with their PIN after the code
      if (x.code === "pin_required" && step === "code") {
        setStep("pin");
        return;
      }
      if (x.code === "pin_required") setPin("");
      setErr(x.message);
    } finally {
      setBusy(false);
    }
  };

  const shownPhone = phone.replace(/\D/g, "").slice(-10);
  const title = step === "phone" ? (googleOn && otpOn ? "Log in" : googleOn ? "Log in with Google" : "Log in with your number") : step === "code" ? "Enter the code" : "Enter your PIN";
  const helper =
    step === "phone"
      ? googleOn && !otpOn
        ? "One tap with your Google account. No passwords."
        : googleOn
          ? "With your Google account, or a 6-digit code for your phone number. No passwords."
          : cfg?.otpDemo
            ? "Get a 6-digit code for your number. No passwords."
            : "We'll send a 6-digit code by SMS. No passwords."
      : step === "code"
        ? cfg?.otpDemo
          ? `Demo code for +91 ${shownPhone.replace(/^(\d{5})(\d)/, "$1 $2")}`
          : `Sent to +91 ${shownPhone.replace(/^(\d{5})(\d)/, "$1 $2")}`
        : "This is a business account, so it has a PIN as well.";
  const errId = `${id}-err`;
  const error = err && (
    <p id={errId} role="alert" className="field-error flex items-start gap-1.5">
      <Icon name="alert" size={15} className="mt-0.5" />
      {err}
    </p>
  );
  const invalid = (on: boolean) => (on && err ? { "aria-invalid": true, "aria-describedby": errId } : {});
  const back = () => {
    setGoogleCred(null);
    setStep("phone");
    setCode("");
    setPin("");
    setErr(null);
  };

  return (
    <>
      <ModalEffects onClose={onClose} />
      <motion.div aria-hidden className="fixed inset-0 z-[80] bg-ink/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} onClick={onClose} />
      <div className="pointer-events-none fixed inset-0 z-[81] flex items-end justify-center sm:items-center sm:p-6">
        <motion.div
          ref={trap}
          role="dialog"
          aria-modal="true"
          aria-label="Log in"
          aria-describedby={`${id}-helper`}
          tabIndex={-1}
          className="pointer-events-auto max-h-[92dvh] w-full overflow-y-auto rounded-t-xl bg-surface px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-2 text-ink shadow-pop outline-none sm:max-w-md sm:rounded-xl sm:p-6"
          initial={sheet ? { y: "100%" } : { opacity: 0, y: 12, scale: 0.98 }}
          animate={sheet ? { y: 0 } : { opacity: 1, y: 0, scale: 1 }}
          exit={sheet ? { y: "100%" } : { opacity: 0, y: 8, scale: 0.98 }}
          transition={sheet ? { type: "spring", stiffness: 380, damping: 38 } : { duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        >
          <div aria-hidden className="mx-auto mb-3 h-1 w-9 rounded-full bg-line-strong sm:hidden" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
              <p id={`${id}-helper`} className="mt-1 text-sm text-ink-2">
                {helper}
              </p>
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className="btn-icon -mr-2 -mt-1 size-10">
              <Icon name="x" size={20} />
            </button>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            {step === "phone" ? (
              <motion.div key="p" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }} className="mt-5 space-y-4">
                {googleOn && (
                  <>
                    <GoogleButton clientId={cfg!.googleClientId!} onCredential={(c) => google(c)} />
                    {gErr && (
                      <p role="alert" className="field-error mt-0 flex items-start gap-1.5">
                        <Icon name="alert" size={15} className="mt-0.5" />
                        {gErr}
                      </p>
                    )}
                    {busy && !otpOn && <p className="text-center text-sm text-ink-3">Logging you in…</p>}
                  </>
                )}
                {googleOn && otpOn && (
                  <p className="flex items-center gap-3 text-xs font-medium text-ink-3">
                    <span aria-hidden className="h-px flex-1 bg-line" />
                    or with your phone number
                    <span aria-hidden className="h-px flex-1 bg-line" />
                  </p>
                )}
                {otpOn && cfg?.otpDemo && (
                  <p className="flex items-start gap-2 rounded-md bg-warning-soft px-3 py-2.5 text-sm text-warning">
                    <Icon name="info" size={16} className="mt-0.5 shrink-0" />
                    <span>
                      <span className="font-semibold">Demo mode:</span> no SMS is sent. Your code appears on screen.
                    </span>
                  </p>
                )}
                {otpOn ? (
                  <form
                  className="space-y-4"
                  noValidate
                  onSubmit={(e) => {
                    e.preventDefault();
                    send();
                  }}
                >
                  <div>
                    <label htmlFor={`${id}-phone`} className="label">
                      Mobile number
                    </label>
                    <div
                      className={`flex min-h-12 items-center gap-2.5 rounded-md border bg-surface px-3 transition-[border-color,box-shadow] focus-within:border-ink focus-within:shadow-[0_0_0_3px_rgba(255,122,26,0.22)] ${err ? "border-danger" : "border-line-strong hover:border-[#bfb5a6]"}`}
                    >
                      <span className="border-r border-line pr-2.5 font-medium tabular-nums text-ink-2">+91</span>
                      <input
                        id={`${id}-phone`}
                        autoFocus
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel-national"
                        placeholder="98765 43210"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="min-w-0 flex-1 bg-transparent py-2 text-lg tabular-nums tracking-wide outline-none placeholder:text-ink-3"
                        {...invalid(true)}
                      />
                    </div>
                    {error}
                  </div>
                  <div>
                    <label htmlFor={`${id}-name`} className="label">
                      Your name <span className="font-normal text-ink-3">(optional)</span>
                    </label>
                    <input id={`${id}-name`} autoComplete="name" placeholder="Your name (optional)" value={name} onChange={(e) => setName(e.target.value)} className="input" />
                  </div>
                  <button disabled={busy} className="btn-primary btn-lg w-full">
                    {busy ? "Sending…" : "Send code"}
                  </button>
                </form>
                ) : (
                  !googleOn && <p className="rounded-md bg-subtle px-3 py-2.5 text-sm text-ink-2">Logging in is paused for a few minutes. Please try again soon.</p>
                )}
                <Consent onNavigate={onClose} />
              </motion.div>
            ) : step === "pin" ? (
              <motion.form
                key="pin"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.12 }}
                className="mt-5 space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  verify();
                }}
              >
                <div>
                  <label htmlFor={`${id}-pin`} className="label">
                    PIN
                  </label>
                  <input
                    id={`${id}-pin`}
                    autoFocus
                    type="password"
                    inputMode="numeric"
                    autoComplete="current-password"
                    maxLength={6}
                    placeholder="••••••"
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
                    className={`input min-h-14 text-center font-mono text-2xl tracking-[0.5em] indent-[0.5em] ${err ? "border-danger" : ""}`}
                    {...invalid(true)}
                  />
                  {error}
                  {!err && (
                    <p className="hint">
                      Your 6-digit PIN (older 4-digit PINs still work). Forgot it?{" "}
                      <Link href="/contact" onClick={onClose} className="underline underline-offset-2">
                        Contact Nukkad
                      </Link>{" "}
                      from your business number.
                    </p>
                  )}
                </div>
                <button disabled={busy || pin.length < 4} className="btn-primary btn-lg w-full">
                  {busy ? "Checking…" : "Log in"}
                </button>
                <p className="text-center">
                  <button type="button" onClick={back} className="link text-sm">
                    {googleCred ? "Back" : "Use a different number"}
                  </button>
                </p>
              </motion.form>
            ) : (
              <motion.form
                key="c"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.12 }}
                className="mt-5 space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  verify();
                }}
              >
                <div>
                  <label htmlFor={`${id}-code`} className="label">
                    6-digit code
                  </label>
                  <input
                    id={`${id}-code`}
                    autoFocus
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    placeholder="••••••"
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                    className={`input min-h-14 text-center font-mono text-2xl tracking-[0.5em] indent-[0.5em] ${err ? "border-danger" : ""}`}
                    {...invalid(true)}
                  />
                  {error}
                </div>
                {devCode && (
                  <div className="flex items-start gap-2 rounded-md bg-info-soft px-3 py-2.5 text-sm text-info">
                    <Icon name="info" size={16} className="mt-0.5" />
                    <p>
                      Demo mode: no SMS is sent. Your code is{" "}
                      <button type="button" onClick={() => setCode(devCode)} className="rounded-sm font-mono font-semibold underline underline-offset-2">
                        {devCode}
                      </button>
                    </p>
                  </div>
                )}
                <button disabled={busy || code.length !== 6} className="btn-primary btn-lg w-full">
                  {busy ? "Checking…" : "Verify & continue"}
                </button>
                <p className="text-center">
                  <button type="button" onClick={back} className="link text-sm">
                    Change number
                  </button>
                </p>
              </motion.form>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </>
  );
}
