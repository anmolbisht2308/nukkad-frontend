import Link from "next/link";
import type { Metadata } from "next";
import { NotFoundSwitch } from "@/components/business/NotFoundSwitch";
import { Icon } from "@/components/ui/Icon";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <NotFoundSwitch>
    <main className="page">
      <div className="mx-auto flex max-w-md flex-col items-center py-12 text-center sm:py-20">
        <span className="grid size-12 place-items-center rounded-lg bg-subtle text-ink-3">
          <Icon name="pin" size={24} />
        </span>
        <p className="mt-5 text-sm font-medium tabular-nums text-ink-3">Error 404</p>
        <h1 className="page-title mt-1">This corner is empty</h1>
        <p className="mt-2 text-ink-2">We couldn&apos;t find that page. It may have moved, or the link has a typo.</p>
        <div className="mt-6 flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          <Link href="/pulse" className="btn-primary">
            See what&apos;s on today
          </Link>
          <Link href="/" className="btn-secondary">
            Go home
          </Link>
        </div>
      </div>
    </main>
    </NotFoundSwitch>
  );
}
