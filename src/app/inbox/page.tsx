"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { useAuth } from "@/components/Auth";
import { api } from "@/lib/api";
import { whenIST } from "@/lib/format";
import { Icon } from "@/components/ui/Icon";
import { EmptyState, ErrorState, PageHeader } from "@/components/ui/Primitives";
import { toast } from "@/components/ui/Toast";

type Note = { _id: string; type: string; title: string; body?: string; link?: string; emoji: string; read: boolean; createdAt: string };

function NoteRow({ n }: { n: Note }) {
  const inner: ReactNode = (
    <>
      <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-md bg-subtle text-xl">
        {n.emoji}
      </span>
      <div className="min-w-0 flex-1">
        <p className={`leading-snug text-ink ${n.read ? "font-medium" : "font-semibold"}`}>
          {!n.read && <span className="sr-only">Unread: </span>}
          {n.title}
        </p>
        {n.body && <p className="mt-0.5 text-sm text-ink-2">{n.body}</p>}
        <p className="mt-1 text-xs text-ink-3">{whenIST(n.createdAt)}</p>
      </div>
      <span aria-hidden className={`mt-2 size-2 shrink-0 rounded-full ${n.read ? "bg-transparent" : "bg-accent"}`} />
    </>
  );
  const cls = `flex items-start gap-3 px-4 py-3.5 ${n.read ? "" : "bg-accent-soft/40"}`;
  return (
    <li>
      {n.link ? (
        <Link href={n.link} className={`${cls} transition-colors hover:bg-subtle`}>
          {inner}
        </Link>
      ) : (
        <div className={cls}>{inner}</div>
      )}
    </li>
  );
}

export default function Inbox() {
  const { user, ready, withLogin } = useAuth();
  const [items, setItems] = useState<Note[] | null>(null);
  const [err, setErr] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!user) return;
    api<{ items: Note[] }>("/api/me/notifications")
      .then((r) => {
        setErr(false);
        setItems(r.items);
        // mark as read after showing the unread state once
        if (r.items.some((n) => !n.read)) setTimeout(() => api("/api/me/notifications/read", { method: "POST" }).catch(() => {}), 1500);
      })
      .catch(() => setErr(true));
  }, [user, tick]);

  const unread = items?.filter((n) => !n.read).length ?? 0;
  const markAll = async () => {
    try {
      await api("/api/me/notifications/read", { method: "POST" });
      setItems((xs) => xs?.map((n) => ({ ...n, read: true })) ?? null);
    } catch (e) {
      toast.error(e);
    }
  };

  return (
    <main className="page-narrow">
      <PageHeader
        title="Notifications"
        description="Trucks you follow going live, opening days, deals, bookings and points."
        actions={
          unread > 0 ? (
            <button type="button" onClick={markAll} className="btn-ghost btn-sm">
              <Icon name="check" size={16} /> Mark all as read
            </button>
          ) : undefined
        }
      />

      <div className="mt-6">
        {ready && !user ? (
          <EmptyState
            icon="bell"
            title="Log in to see your alerts"
            body="Follow trucks and shops, and their updates land here."
            action={
              <button onClick={() => withLogin()} className="btn-primary">
                Log in
              </button>
            }
          />
        ) : err ? (
          <ErrorState message="Couldn't load notifications." onRetry={() => setTick((x) => x + 1)} />
        ) : !items ? (
          <ul aria-hidden className="panel divide-y divide-line">
            {[0, 1, 2, 3].map((i) => (
              <li key={i} className="flex gap-3 px-4 py-3.5">
                <span className="skeleton size-10 shrink-0" />
                <span className="flex-1 space-y-2">
                  <span className="skeleton block h-4 w-2/3" />
                  <span className="skeleton block h-3 w-1/3" />
                </span>
              </li>
            ))}
          </ul>
        ) : items.length === 0 ? (
          <EmptyState
            icon="bell"
            title="No notifications yet"
            body="Nothing yet. Follow a food truck or tap Notify me on an opening to get alerts here."
            action={
              <Link href="/pulse" className="btn-primary">
                Explore
              </Link>
            }
          />
        ) : (
          <>
            {unread > 0 && (
              <p className="mb-2 text-sm text-ink-3" aria-live="polite">
                {unread} unread
              </p>
            )}
            <ul className="panel divide-y divide-line overflow-hidden">
              {items.map((n) => (
                <NoteRow key={n._id} n={n} />
              ))}
            </ul>
          </>
        )}
      </div>
    </main>
  );
}
