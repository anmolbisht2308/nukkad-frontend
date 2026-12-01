"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import BusinessView from "@/components/business/BusinessView";
import { useAuth } from "@/components/Auth";
import { api, type Business, type Deal } from "@/lib/api";

/** A listing waiting for approval is hidden from the public, but its owner and admins can still preview it. */
export default function BusinessNotFound() {
  const { slug } = useParams<{ slug: string }>();
  const { user, ready } = useAuth();
  const [preview, setPreview] = useState<{ business: Business; deals: Deal[] } | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (!ready) return;
    if (!user) return void Promise.resolve().then(() => setChecked(true));
    api<{ business: Business; deals: Deal[] }>(`/api/businesses/${encodeURIComponent(slug)}`)
      .then(setPreview)
      .catch(() => {})
      .finally(() => setChecked(true));
  }, [ready, user, slug]);

  if (preview) return <BusinessView business={preview.business} deals={preview.deals} />;
  if (!checked) return <div className="h-[60vh] animate-pulse bg-ink/5" />;
  return (
    <main className="mx-auto flex min-h-[80svh] max-w-xl flex-col items-center justify-center px-5 pt-24 text-center">
      <p className="text-6xl" aria-hidden>🛺</p>
      <h1 className="mt-4 font-display text-4xl font-extrabold tracking-tight sm:text-5xl">This place isn&apos;t on Nukkad</h1>
      <p className="mt-3 text-ink/70">The link may be wrong, or the listing is still waiting for approval.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/pulse" className="btn-primary">See what&apos;s on today</Link>
        <Link href="/list" className="inline-flex min-h-11 items-center rounded-2xl px-5 py-3 font-semibold ring-1 ring-ink/15 hover:bg-ink/5">List your business</Link>
      </div>
    </main>
  );
}
