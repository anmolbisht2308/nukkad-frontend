import type { Metadata } from "next";
import Link from "next/link";
import { ContactLines, LegalPage, operatorName, Section } from "@/components/legal/Legal";
import { BRAND } from "@/lib/brand";
import { pageMeta, SITE_HOST } from "@/lib/site";

export const metadata: Metadata = pageMeta({
  title: "Terms of use",
  description: `The rules for using ${BRAND.name}: accounts, deals, court bookings, tournaments, listings, reviews and Nukkad Points.`,
  path: "/terms",
});

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of use"
      intro={
        <p>
          These terms apply when you use {BRAND.name} at {SITE_HOST}. {BRAND.name} is run by {operatorName()}. By logging in or using the service you agree to them, so please
          read them. They sit alongside our <Link href="/privacy">Privacy policy</Link> and <Link href="/refund">refund and cancellation policy</Link>.
        </p>
      }
    >
      <Section title="What Nukkad is">
        <p>
          {BRAND.name} helps you find what&apos;s on in your city: food trucks, shops, deals, courts to book, games, tournaments and events. The businesses, venues and organisers
          on {BRAND.name} are independent. They, not {BRAND.name}, provide the food, products, courts, tournaments and events, and they are responsible for them.
        </p>
      </Section>

      <Section title="Your account">
        <ul>
          <li>You must be 18 or over.</li>
          <li>Use your own phone number or Google account, one account per person, and keep your login and any PIN to yourself.</li>
          <li>You are responsible for what is done from your account. Tell us straight away if you think someone else is using it.</li>
        </ul>
      </Section>

      <Section title="Deals and coupons">
        <ul>
          <li>Deals are offered by the business. Each has its own limit, end date and conditions, shown on the deal.</li>
          <li>A coupon is for you, once, at that business. It has no cash value and can&apos;t be sold or swapped.</li>
          <li>If a business won&apos;t honour a valid coupon, tell us. We can remove deals or businesses that don&apos;t keep their word.</li>
        </ul>
      </Section>

      <Section title="Court bookings and open games">
        <ul>
          <li>A booking holds a court for the time you picked. Unless the booking says it&apos;s paid online, you pay the venue at the counter before you play.</li>
          <li>Follow the venue&apos;s own rules on the day.</li>
          <li>You can cancel free of charge up to 2 hours before the start. Please cancel if you can&apos;t make it, so someone else can play.</li>
          <li>Don&apos;t book slots you don&apos;t mean to use. We may cancel bookings and limit accounts that hold courts without turning up.</li>
          <li>When you post an open game, you are the host: agree the share and the details with the players who join.</li>
        </ul>
      </Section>

      <Section title="Tournaments and events">
        <p>
          Organisers set the format, rules, entry fee, prizes and schedule, and they run the tournament or event. Any prize is the organiser&apos;s promise, not {BRAND.name}&apos;s.
        </p>
      </Section>

      <Section title="Listing a business">
        <ul>
          <li>Only list a business you own or are allowed to represent, with true details.</li>
          <li>We check listings before they go public and may refuse or remove one, for example if it is fake, misleading or breaks the law.</li>
          <li>You are responsible for your deals, prices, food safety, licences and the service you give. Honour the coupons you issue.</li>
          <li>Listing is free for launch merchants. If we ever introduce charges, we will tell you in advance and nothing will be charged without your agreement.</li>
        </ul>
      </Section>

      <Section title="Reviews and what you post">
        <ul>
          <li>Reviews are for real visits. Be honest and fair. No abuse, hate, personal details of others, or paid or fake reviews.</li>
          <li>You keep ownership of what you post, and you let {BRAND.name} show it on the service.</li>
          <li>We may remove anything that breaks these terms or the law.</li>
        </ul>
      </Section>

      <Section title="Nukkad Points">
        <p>
          Points are a thank-you for using {BRAND.name}. They have no cash value, can&apos;t be transferred, and we may change how they are earned or used. We may remove points
          earned by cancelled bookings, fake accounts or other abuse.
        </p>
      </Section>

      <Section title="Things you must not do">
        <ul>
          <li>Create fake accounts or pretend to be someone else.</li>
          <li>Abuse deals, bookings or points, for example by claiming coupons you won&apos;t use or blocking courts.</li>
          <li>Copy or scrape the service, attack it, or try to get into accounts that aren&apos;t yours.</li>
          <li>Use {BRAND.name} for anything illegal.</li>
        </ul>
        <p>We may suspend or close accounts that do these things.</p>
      </Section>

      <Section title="Our responsibility">
        <p>
          We work hard to keep {BRAND.name} accurate and running, but trucks move, shops change their plans and the service may sometimes be down. We provide it &ldquo;as
          is&rdquo;. To the extent the law allows, {BRAND.name} is not responsible for what businesses, venues or organisers do or fail to do, or for indirect losses. Nothing here
          limits your rights under Indian consumer law.
        </p>
      </Section>

      <Section title="Changes and the law">
        <p>
          We may update these terms. If a change matters, we will tell logged-in users in the app before it applies. These terms are governed by the laws of India.
        </p>
      </Section>

      <Section title="Contact">
        <ContactLines />
        <p>
          More ways to reach us are on the <Link href="/contact">contact page</Link>.
        </p>
      </Section>
    </LegalPage>
  );
}
