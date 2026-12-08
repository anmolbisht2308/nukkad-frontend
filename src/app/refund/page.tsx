import type { Metadata } from "next";
import Link from "next/link";
import { ContactLines, LegalPage, Section } from "@/components/legal/Legal";
import { BRAND } from "@/lib/brand";
import { PAYMENTS_LIVE } from "@/lib/pay";
import { pageMeta } from "@/lib/site";

export const metadata: Metadata = pageMeta({
  title: "Refunds & cancellations",
  description: `How cancelling works on ${BRAND.name}: court bookings, tournament entries, event stalls and coupons, and when money is refunded.`,
  path: "/refund",
});

export default function RefundPage() {
  return (
    <LegalPage
      title="Refunds & cancellations"
      intro={
        PAYMENTS_LIVE ? (
          <p>How cancelling works, and when and how money paid online through {BRAND.name} is refunded.</p>
        ) : (
          <p>
            Right now nothing is paid online through {BRAND.name}. Bookings are paid at the venue, and entry fees and stall fees are paid to the organiser. So there is nothing
            for us to refund yet. This page explains cancelling today, and the rules that will apply once online payment is switched on.
          </p>
        )
      }
    >
      <Section title="Court bookings">
        <ul>
          <li>You can cancel free of charge from My bookings up to 2 hours before the start. The slot opens up for others straight away.</li>
          <li>Within 2 hours of the start, or if you don&apos;t turn up, the booking can&apos;t be cancelled in the app. Talk to the venue.</li>
          <li><strong>Paid at the venue:</strong> any money is between you and the venue, under the venue&apos;s own policy.</li>
          <li>
            <strong>Paid online</strong> (when available): cancelled in time, or cancelled by the venue, you get the full amount back to the way you paid. Refunds start within 2
            working days; banks and UPI apps usually show them within 5 to 7 working days. No refund for a no-show or a late cancellation, unless the venue agrees.
          </li>
          <li>When you split a booking, friends pay you back directly. {BRAND.name} only keeps track of who has paid.</li>
        </ul>
      </Section>

      <Section title="Tournament entry fees">
        <ul>
          <li>The organiser sets the entry fee and decides on refunds if a team pulls out.</li>
          <li>If an entry fee was paid online and the organiser cancels the tournament, the full fee is refunded.</li>
        </ul>
      </Section>

      <Section title="Event stalls">
        <ul>
          <li>Stall fees go to the event organiser, under their terms.</li>
          <li>If a stall fee was paid online and the event is cancelled, the full fee is refunded.</li>
        </ul>
      </Section>

      <Section title="Deals and coupons">
        <p>Coupons are free and have no cash value, so there is nothing to refund. If a business wouldn&apos;t accept a valid coupon, tell us and we&apos;ll take it up with them.</p>
      </Section>

      <Section title="Something went wrong?">
        <p>
          If you were charged twice, charged for a booking that failed, or a refund hasn&apos;t arrived, contact us with the booking date and venue. Please don&apos;t send card or
          bank details.
        </p>
        <ContactLines />
        <p>
          See also our <Link href="/terms">Terms</Link>.
        </p>
      </Section>
    </LegalPage>
  );
}
