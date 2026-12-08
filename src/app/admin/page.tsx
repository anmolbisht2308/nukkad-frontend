"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/Auth";
import { api, type Business } from "@/lib/api";
import { kindLabel, whenIST } from "@/lib/format";
import { toast } from "@/components/ui/Toast";
import { Icon, WhatsAppIcon } from "@/components/ui/Icon";
import { BizAvatar, EmptyState, ErrorState, PageHeader, Segmented } from "@/components/ui/Primitives";
import { Numbers } from "@/components/admin/Numbers";

type Row = Business & { createdAt: string; owner?: { name?: string; phone?: string } };
type Status = "pending" | "live" | "rejected";
const TABS: { id: Status; label: string }[] = [
  { id: "pending", label: "To approve" },
  { id: "rejected", label: "Sent back" },
  { id: "live", label: "Live" },
];
const DEFAULT_REASON = "Please add the full address and a phone number";
const EMPTY: Record<Status, { title: string; body: string }> = {
  pending: { title: "Nothing waiting", body: "New listings from business owners show up here for a check." },
  rejected: { title: "Nothing sent back", body: "Listings you send back for changes wait here until the owner fixes them." },
  live: { title: "No live listings", body: "Approved listings appear here." },
};

/** Inline "send back" form: the owner sees the reason on their dashboard. */
function SendBack({ b, onCancel, onSend }: { b: Row; onCancel: () => void; onSend: (reason: string) => Promise<void> }) {
  const [reason, setReason] = useState(DEFAULT_REASON);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const id = `reason-${b._id}`;
  return (
    <form
      className="mt-4 rounded-md border border-line-strong bg-subtle/50 p-3 sm:p-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (reason.trim().length < 3) return setErr("Write at least a few words so the owner knows what to fix.");
        setBusy(true);
        try {
          await onSend(reason.trim());
        } finally {
          setBusy(false);
        }
      }}
    >
      <label htmlFor={id} className="label">What should {b.name} change?</label>
      <textarea
        id={id}
        autoFocus
        rows={2}
        maxLength={300}
        value={reason}
        onChange={(e) => {
          setReason(e.target.value);
          setErr(null);
        }}
        aria-invalid={err ? true : undefined}
        aria-describedby={err ? `${id}-err` : `${id}-hint`}
        className="input"
      />
      {err ? <p id={`${id}-err`} role="alert" className="field-error">{err}</p> : <p id={`${id}-hint`} className="hint">The owner sees this on their dashboard and gets a notification.</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <button disabled={busy} className="btn-primary w-full sm:w-auto">{busy ? "Sending…" : "Send back to owner"}</button>
        <button type="button" onClick={onCancel} className="btn-ghost w-full sm:w-auto">Cancel</button>
      </div>
    </form>
  );
}

/** Nukkad staff: every self-listed business is checked here before the city sees it. */
export default function Admin() {
  const { user, ready, withLogin } = useAuth();
  const [tab, setTab] = useState<Status>("pending");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [counts, setCounts] = useState<Partial<Record<Status, number>>>({});
  const [sendingBack, setSendingBack] = useState<string | null>(null);
  const [acting, setActing] = useState<string | null>(null);
  const isAdmin = user?.role === "admin";
  // two views: Listings (default) and Numbers. The Monday digest links to /admin?tab=numbers.
  const [view, setView] = useState<"listings" | "numbers">("listings");
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("tab") === "numbers") void Promise.resolve().then(() => setView("numbers"));
  }, []);

  const load = useCallback(
    (t: Status) =>
      api<{ items: Row[]; counts: Partial<Record<Status, number>> }>(`/api/admin/businesses?status=${t}`)
        .then((r) => {
          setRows(r.items);
          setCounts(r.counts);
          setFailed(false);
        })
        .catch((x) => {
          setFailed(true);
          toast.error(x);
        }),
    []
  );
  useEffect(() => {
    if (isAdmin && view === "listings") load(tab);
  }, [isAdmin, tab, load, view]);

  const switchTab = (t: Status) => {
    if (t === tab) return;
    setRows(null);
    setFailed(false);
    setSendingBack(null);
    setTab(t);
  };

  const act = async (b: Row, action: "approve" | "reject", reason?: string) => {
    setActing(b._id);
    try {
      await api(`/api/admin/businesses/${b._id}/${action}`, { body: action === "reject" ? { reason } : {}, method: "POST" });
      toast.success(action === "approve" ? `${b.name} is live` : `Sent back to ${b.name}`, { emoji: action === "approve" ? "🎉" : "✏️" });
      setSendingBack(null);
      load(tab);
    } catch (x) {
      toast.error(x);
    } finally {
      setActing(null);
    }
  };

  if (ready && !isAdmin)
    return (
      <main className="page-narrow">
        <div className="mx-auto flex max-w-sm flex-col items-center pt-8 text-center">
          <span className="grid size-12 place-items-center rounded-lg bg-subtle text-ink-2"><Icon name="lock" size={22} /></span>
          <h1 className="page-title mt-4">Staff only</h1>
          <p className="page-desc">Log in with a Nukkad admin account to review listings.</p>
          {!user && <button onClick={() => withLogin()} className="btn-primary btn-lg mt-6 w-full sm:w-auto">Log in</button>}
        </div>
      </main>
    );

  return (
    <main className="page">
      <PageHeader
        eyebrow="Nukkad admin"
        title={view === "numbers" ? "Numbers" : "Listings"}
        description={view === "numbers" ? "This week in the city: verified visits, merchants, channels and funnels." : "Check every self-listed business before the city sees it."}
      />
      <Segmented
        className="mt-6"
        label="Admin section"
        value={view}
        onChange={(v) => {
          setView(v);
          try {
            window.history.replaceState(window.history.state, "", v === "numbers" ? "/admin?tab=numbers" : "/admin");
          } catch {}
        }}
        options={[
          { value: "listings", label: "Listings" },
          { value: "numbers", label: "Numbers" },
        ]}
      />
      {view === "numbers" ? (
        <div className="mt-6">
          <Numbers />
        </div>
      ) : (
      <>
      <Segmented
        className="mt-6"
        label="Listing status"
        value={tab}
        onChange={switchTab}
        options={TABS.map((t) => ({ value: t.id, label: t.label, count: counts[t.id] ?? 0 }))}
      />

      <div className="mt-6">
        {failed && !rows ? (
          <ErrorState message="Couldn't load listings." onRetry={() => load(tab)} />
        ) : !rows ? (
          <div aria-hidden className="panel divide-y divide-line">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex gap-3 p-4 sm:p-5">
                <div className="skeleton size-11 shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="skeleton h-5 w-48" />
                  <div className="skeleton h-4 w-full max-w-sm" />
                  <div className="skeleton h-4 w-full max-w-md" />
                </div>
              </div>
            ))}
          </div>
        ) : rows.length === 0 ? (
          <EmptyState icon={tab === "pending" ? "check" : "inbox"} title={EMPTY[tab].title} body={EMPTY[tab].body} />
        ) : (
          <ul className="panel divide-y divide-line">
            {rows.map((b) => {
              const facts = (
                [
                  ["Owner", b.owner ? `${b.owner.name ?? "No name"} · +91 ${b.owner.phone}` : "Nukkad"],
                  ["Customer phone", b.phone],
                  ["Address", b.address],
                  ["Hours", b.hours],
                  ["Tagline", b.tagline],
                  ["Opening", b.opening.status === "coming_soon" && b.opening.date ? `Coming ${whenIST(b.opening.date)}` : "Open now"],
                  ["Note sent", b.reviewNote],
                ] as [string, string | undefined][]
              ).filter(([, v]) => v);
              const busy = acting === b._id;
              return (
                <li key={b._id}>
                  <article aria-labelledby={`n-${b._id}`} className="p-4 sm:p-5">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                      <div className="flex min-w-0 flex-1 gap-3">
                        <BizAvatar b={b} size={44} />
                        <div className="min-w-0">
                          <h2 id={`n-${b._id}`} className="break-words text-base font-semibold text-ink">{b.name}</h2>
                          <p className="text-sm text-ink-2">
                            {kindLabel[b.kind]} · {b.area}
                            {b.city ? `, ${b.city}` : ""}
                          </p>
                          <p className="text-xs text-ink-3">Listed {whenIST(b.createdAt)}</p>
                        </div>
                      </div>
                      {tab !== "live" && (
                        <div className="flex shrink-0 gap-2">
                          <button disabled={busy} onClick={() => act(b, "approve")} className="btn-primary flex-1 sm:flex-none">
                            <Icon name="check" size={16} /> Approve
                          </button>
                          {tab === "pending" && (
                            <button disabled={busy} onClick={() => setSendingBack((s) => (s === b._id ? null : b._id))} aria-expanded={sendingBack === b._id} className="btn-secondary flex-1 sm:flex-none">
                              Send back
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    <dl className="mt-4 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                      {facts.map(([k, v]) => (
                        <div key={k} className={k === "Note sent" || k === "Address" ? "sm:col-span-2" : ""}>
                          <dt className="text-xs text-ink-3">{k}</dt>
                          <dd className="break-words text-ink">{v}</dd>
                        </div>
                      ))}
                      {b.description && (
                        <div className="sm:col-span-2">
                          <dt className="text-xs text-ink-3">Description</dt>
                          <dd className="break-words text-ink-2">{b.description}</dd>
                        </div>
                      )}
                    </dl>

                    <p className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
                      <Link href={`/b/${b.slug}`} className="link inline-flex min-h-8 items-center gap-1">
                        Preview page
                      </Link>
                      <a href={`https://www.google.com/maps/search/?api=1&query=${b.location.coordinates[1]},${b.location.coordinates[0]}`} target="_blank" rel="noreferrer" className="link inline-flex min-h-8 items-center gap-1.5">
                        <Icon name="pin" size={15} /> Check location
                      </a>
                      {b.owner?.phone && (
                        <a href={`https://wa.me/91${b.owner.phone}`} target="_blank" rel="noreferrer" className="link inline-flex min-h-8 items-center gap-1.5">
                          <WhatsAppIcon size={15} /> WhatsApp the owner
                        </a>
                      )}
                    </p>

                    {sendingBack === b._id && <SendBack b={b} onCancel={() => setSendingBack(null)} onSend={(reason) => act(b, "reject", reason)} />}
                  </article>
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
