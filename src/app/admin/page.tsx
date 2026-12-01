"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/Auth";
import { api, type Business } from "@/lib/api";
import { kindLabel, whenIST } from "@/lib/format";
import { toast } from "@/components/ui/Toast";

type Row = Business & { createdAt: string; owner?: { name?: string; phone?: string } };
type Status = "pending" | "live" | "rejected";
const TABS: { id: Status; label: string }[] = [
  { id: "pending", label: "To approve" },
  { id: "rejected", label: "Sent back" },
  { id: "live", label: "Live" },
];

/** Nukkad staff: every self-listed business is checked here before the city sees it. */
export default function Admin() {
  const { user, ready, withLogin } = useAuth();
  const [tab, setTab] = useState<Status>("pending");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [counts, setCounts] = useState<Partial<Record<Status, number>>>({});
  const isAdmin = user?.role === "admin";

  const load = useCallback(
    (t: Status) =>
      api<{ items: Row[]; counts: Partial<Record<Status, number>> }>(`/api/admin/businesses?status=${t}`)
        .then((r) => {
          setRows(r.items);
          setCounts(r.counts);
        })
        .catch((x) => toast.error(x)),
    []
  );
  useEffect(() => {
    if (isAdmin) load(tab);
  }, [isAdmin, tab, load]);

  const act = async (b: Row, action: "approve" | "reject") => {
    let reason: string | null = null;
    if (action === "reject") {
      reason = window.prompt(`What should ${b.name} change? The owner sees this.`, "Please add the full address and a phone number");
      if (!reason || reason.trim().length < 3) return;
    }
    try {
      await api(`/api/admin/businesses/${b._id}/${action}`, { body: action === "reject" ? { reason } : {}, method: "POST" });
      toast.success(action === "approve" ? `${b.name} is live` : `Sent back to ${b.name}`, { emoji: action === "approve" ? "🎉" : "✏️" });
      load(tab);
    } catch (x) {
      toast.error(x);
    }
  };

  if (ready && !isAdmin)
    return (
      <main className="mx-auto max-w-md px-5 pt-36 text-center">
        <h1 className="font-display text-4xl font-extrabold">Staff only</h1>
        <p className="mt-2 text-ink/60">Log in with a Nukkad admin account to review listings.</p>
        {!user && <button onClick={() => withLogin()} className="btn-primary mt-6">Log in</button>}
      </main>
    );

  return (
    <main className="mx-auto max-w-4xl px-5 pb-24 pt-28">
      <p className="text-sm font-medium text-ink/60">Nukkad admin</p>
      <h1 className="font-display text-4xl font-extrabold tracking-tight">Listings</h1>
      <div role="tablist" aria-label="Listing status" className="mt-6 flex gap-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${tab === t.id ? "bg-ink text-cream" : "bg-ink/5 text-ink/70"}`}
          >
            {t.label} {counts[t.id] ? <span className="opacity-70">· {counts[t.id]}</span> : null}
          </button>
        ))}
      </div>

      <div className="mt-6 space-y-3">
        {rows && rows.length === 0 && <p className="rounded-3xl bg-white p-6 text-ink/60">{tab === "pending" ? "Nothing waiting. 🎉" : "None."}</p>}
        {rows?.map((b) => (
          <article key={b._id} className="rounded-3xl bg-white p-5">
            <div className="flex flex-wrap items-start gap-3">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-2xl" style={{ background: `linear-gradient(135deg, ${b.theme.from}, ${b.theme.to})` }}>{b.emoji}</span>
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-xl font-bold">{b.name}</h2>
                <p className="text-sm text-ink/60">
                  {kindLabel[b.kind]} · {b.area}, {b.city} · listed {whenIST(b.createdAt)}
                </p>
              </div>
              {tab !== "live" && (
                <div className="flex gap-2">
                  <button onClick={() => act(b, "approve")} className="rounded-xl bg-ink px-4 py-2 text-sm font-semibold text-cream">Approve</button>
                  {tab === "pending" && <button onClick={() => act(b, "reject")} className="rounded-xl bg-ink/5 px-4 py-2 text-sm font-semibold">Send back</button>}
                </div>
              )}
            </div>
            <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
              {[
                ["Owner", b.owner ? `${b.owner.name ?? "No name"} · +91 ${b.owner.phone}` : "Nukkad"],
                ["Customer phone", b.phone],
                ["Address", b.address],
                ["Hours", b.hours],
                ["Tagline", b.tagline],
                ["Opening", b.opening.status === "coming_soon" && b.opening.date ? `Coming ${whenIST(b.opening.date)}` : "Open now"],
                ["Note sent", b.reviewNote],
              ]
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={k} className="flex gap-2">
                    <dt className="shrink-0 text-ink/60">{k}</dt>
                    <dd className="min-w-0 break-words font-medium">{v}</dd>
                  </div>
                ))}
            </dl>
            {b.description && <p className="mt-2 text-sm text-ink/70">{b.description}</p>}
            <p className="mt-3 flex flex-wrap gap-3 text-sm">
              <Link href={`/b/${b.slug}`} className="font-semibold underline underline-offset-4">Preview page</Link>
              <a href={`https://www.google.com/maps/search/?api=1&query=${b.location.coordinates[1]},${b.location.coordinates[0]}`} target="_blank" rel="noreferrer" className="font-semibold underline underline-offset-4">Check location</a>
              {b.owner?.phone && <a href={`https://wa.me/91${b.owner.phone}`} target="_blank" rel="noreferrer" className="font-semibold underline underline-offset-4">WhatsApp the owner</a>}
            </p>
          </article>
        ))}
      </div>
    </main>
  );
}
