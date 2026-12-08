import type { Metadata } from "next";
import Link from "next/link";
import { ContactLines, grievanceWho, LegalPage, Section } from "@/components/legal/Legal";
import { BRAND } from "@/lib/brand";
import { pageMeta } from "@/lib/site";

export const metadata: Metadata = pageMeta({
  title: "Contact us",
  description: `How to reach ${BRAND.name} for help with an account, a booking, a coupon or a business listing, and how to raise a privacy complaint.`,
  path: "/contact",
});

export default function ContactPage() {
  return (
    <LegalPage title="Contact us" intro={<p>Questions, problems with a booking or coupon, a business to list, or a privacy request: this is how to reach us.</p>}>
      <Section title="Support">
        <ContactLines />
        <p>We aim to reply within 2 working days.</p>
      </Section>

      <Section title="Help with an account">
        <p>
          Write from the phone number or Google account linked to your {BRAND.name} account, so we can check it&apos;s you. For a business account that forgot its PIN, write
          from the business&apos;s registered number. We never ask for your login code, PIN, card or bank details.
        </p>
      </Section>

      <Section title="Businesses">
        <p>
          Want your food truck, café, shop or turf on {BRAND.name}? <Link href="/list">List it yourself in two minutes</Link>. It&apos;s free for launch merchants.
        </p>
      </Section>

      <Section title="Privacy requests and complaints">
        <p>
          To see, correct or delete your data, or to make a complaint, write to {grievanceWho()} using the details above. We reply within 7 days and resolve requests within 30
          days. Read how we use data in our <Link href="/privacy">Privacy policy</Link>.
        </p>
      </Section>
    </LegalPage>
  );
}
