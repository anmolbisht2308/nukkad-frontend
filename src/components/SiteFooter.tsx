import Link from "next/link";
import { BRAND } from "@/lib/brand";

/** One footer for every page: the main places, then the policy pages (needed for DPDP notice and payment-provider checks). */
export function SiteFooter() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-6 text-sm text-ink-3 sm:px-6 md:flex-row md:items-start md:justify-between lg:px-8">
        <p>
          <span className="font-display text-base text-ink">{BRAND.name}</span> · Made in {BRAND.city}, for the cities like it
        </p>
        <nav aria-label="Footer" className="flex flex-col gap-3 sm:flex-row sm:gap-8">
          <ul className="flex flex-wrap gap-x-4 gap-y-1">
            <li><Link href="/pulse" className="link inline-flex min-h-11 items-center md:min-h-8">What&apos;s on</Link></li>
            <li><Link href="/play" className="link inline-flex min-h-11 items-center md:min-h-8">Book a turf</Link></li>
            <li><Link href="/list" className="link inline-flex min-h-11 items-center md:min-h-8">List your business</Link></li>
          </ul>
          <ul className="flex flex-wrap gap-x-4 gap-y-1">
            <li><Link href="/privacy" className="link inline-flex min-h-11 items-center md:min-h-8">Privacy</Link></li>
            <li><Link href="/terms" className="link inline-flex min-h-11 items-center md:min-h-8">Terms</Link></li>
            <li><Link href="/refund" className="link inline-flex min-h-11 items-center md:min-h-8">Refunds</Link></li>
            <li><Link href="/contact" className="link inline-flex min-h-11 items-center md:min-h-8">Contact</Link></li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
