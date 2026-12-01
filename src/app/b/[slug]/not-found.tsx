"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import BusinessView from "@/components/business/BusinessView";
import { useAuth } from "@/components/Auth";
import { Icon } from "@/components/ui/Icon";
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
  if (!checked)
    return (
      <main className="page" aria-busy="true">
        <span className="sr-only">Loading…</span>
        <div className="flex items-center gap-4">
          <div className="skeleton size-16 rounded-lg" />
          <div className="flex-1 space-y-2">
            <div className="skeleton h-7 w-2/3 max-w-xs" />
            <div className="skeleton h-4 w-1/2 max-w-[14rem]" />
          </div>
        </div>
        <div className="skeleton mt-8 h-40 w-full rounded-lg" />
      </main>
    );
  return (
    <main className="page">
      <div className="mx-auto flex max-w-md flex-col items-center py-12 text-center sm:py-20">
        <span className="grid size-12 place-items-center rounded-lg bg-subtle text-ink-3">
          <Icon name="store" size={24} />
        </span>
        <h1 className="page-title mt-5">This place isn&apos;t on Nukkad</h1>
        <p className="mt-2 text-ink-2">The link may be wrong, or the listing is still waiting for approval.</p>
        <div className="mt-6 flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          <Link href="/pulse" className="btn-primary">
            See what&apos;s on today
          </Link>
          <Link href="/list" className="btn-secondary">
            List your business
          </Link>
        </div>
      </div>
    </main>
  );
}
