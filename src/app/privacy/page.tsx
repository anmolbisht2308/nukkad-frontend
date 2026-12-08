import type { Metadata } from "next";
import Link from "next/link";
import { ContactLines, grievanceWho, LegalPage, Section } from "@/components/legal/Legal";
import { BRAND } from "@/lib/brand";
import { pageMeta } from "@/lib/site";

export const metadata: Metadata = pageMeta({
  title: "Privacy policy",
  description: `What ${BRAND.name} collects, why, who sees it, how long we keep it and how to get it deleted. Written for India's Digital Personal Data Protection Act, 2023.`,
  path: "/privacy",
});

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy policy"
      intro={
        <p>
          {BRAND.name} is a city app for {BRAND.city} and nearby cities. This page says, in plain words, what personal data we collect, why, who sees it, how long we keep it
          and how you can get it corrected or deleted. It follows India&apos;s Digital Personal Data Protection Act, 2023 (the DPDP Act).
        </p>
      }
    >
      <Section title="What we collect">
        <ul>
          <li><strong>Your login.</strong> Your mobile number, or the email address and name on your Google account if you choose &ldquo;Continue with Google&rdquo;. Your name if you add one.</li>
          <li><strong>What you do on Nukkad.</strong> Deals you claim and redeem, businesses you follow or ask to be notified about, events you say you&apos;re going to, reviews you write, Nukkad Points, and your notifications.</li>
          <li><strong>Bookings and teams.</strong> Court bookings (venue, time, amount, how you&apos;ll pay). If you split a booking or register a team, the names you type for friends or players, and their phone numbers if you choose to add them.</li>
          <li><strong>Business listings.</strong> If you list a business: its name, address, area, phone number, hours, photos, deals and, for food trucks, the spot where you go live. If you tap GPS, we use your phone&apos;s location once to place the truck on the map. We never track location in the background.</li>
          <li><strong>The early list.</strong> If you join it: your WhatsApp number, name (optional) and whether you&apos;re a foodie, player, business, venue or organiser.</li>
          <li><strong>On your device.</strong> Your login token, city and language choice are kept in your browser&apos;s storage so you stay logged in. We don&apos;t use cookies for tracking, advertising cookies or third-party trackers.</li>
          <li><strong>Visit counts.</strong> Anonymous counts of pages opened and buttons tapped (see &ldquo;Counting visits&rdquo; below).</li>
          <li><strong>Server logs.</strong> Like any website, our servers keep short technical logs (including IP addresses) to keep the service secure and working.</li>
        </ul>
      </Section>

      <Section title="Counting visits">
        <p>
          To see what&apos;s working, {BRAND.name} counts page visits and taps, such as opening a page, tapping Claim, Directions or Share, or switching language. We
          don&apos;t use cookies for this, we don&apos;t store your IP address, and these counts are never linked to your phone number, email or name. We never record what
          you type.
        </p>
        <ul>
          <li>A random code, kept only for as long as the browser tab is open, groups the pages of one visit.</li>
          <li>If you arrived from a {BRAND.name} link (for example our Instagram, a poster&apos;s QR code or a WhatsApp share), your browser remembers that channel, and we note it on your account when you sign up.</li>
          <li>Counts are deleted after 120 days.</li>
          <li>If your browser sends &ldquo;Global Privacy Control&rdquo; or &ldquo;Do Not Track&rdquo;, it sends no counts at all.</li>
        </ul>
      </Section>

      <Section title="Why we use it">
        <ul>
          <li>To log you in and keep your account secure.</li>
          <li>To run what you ask for: coupons, bookings, open games, tournaments, events, follows and notifications.</li>
          <li>To let a business, venue or organiser serve you (see &ldquo;Who sees it&rdquo;).</li>
          <li>To stop fake accounts, spam and abuse.</li>
          <li>To count, in total, what is working so we can improve Nukkad.</li>
        </ul>
        <p>We do not sell your personal data, and we do not use it for advertising.</p>
      </Section>

      <Section title="Who sees it">
        <ul>
          <li><strong>The business you visit.</strong> When you redeem a coupon, the business sees the coupon and its code.</li>
          <li><strong>The venue you book.</strong> The venue sees your name, phone number and booking so it can hold your slot.</li>
          <li><strong>The organiser.</strong> When you register a team, the organiser sees the team name, players and any phone numbers you added.</li>
          <li><strong>Everyone.</strong> Business pages, deals, events and tournaments are public. Your first name appears next to reviews you write, and your name may appear on the city points leaderboard.</li>
          <li><strong>Service providers.</strong> Our hosting and database providers (Google Cloud in India, MongoDB Atlas and Netlify) store and serve data for us. Google handles sign-in if you choose Google. If online payments or SMS codes are switched on, the payment or SMS provider receives only what it needs to do that job.</li>
          <li><strong>The law.</strong> If a court or government authority lawfully asks for data, we may have to share it.</li>
        </ul>
      </Section>

      <Section title="How long we keep it">
        <ul>
          <li>Your account and activity: while your account is open. When you ask us to delete it, we delete or anonymise it within 30 days.</li>
          <li>Booking and payment records: if money was paid online, we keep that record for as long as Indian tax and accounting law requires, then delete it.</li>
          <li>Friends&apos; and players&apos; phone numbers you added: only as long as the booking or tournament needs them, and deleted with your account.</li>
          <li>The early list: until we have told you about launch, or until you ask us to remove you.</li>
          <li>Server logs: about 30 days.</li>
        </ul>
      </Section>

      <Section title="Your rights">
        <p>Under the DPDP Act you can ask us to:</p>
        <ul>
          <li>tell you what personal data we hold about you and who we&apos;ve shared it with;</li>
          <li>correct or update it;</li>
          <li>delete it, which also withdraws your consent (some features stop working once it&apos;s gone);</li>
          <li>name someone to act for you if you die or can no longer act yourself.</li>
        </ul>
        <p>
          To do any of this, contact us from the phone number or Google account linked to your Nukkad account, so we know it&apos;s you. We reply within 7 days and finish
          within 30 days.
        </p>
      </Section>

      <Section title="Adding other people's numbers">
        <p>
          Only add a friend&apos;s or player&apos;s phone number if they are happy for you to share it. It is optional, and it&apos;s used only for that booking or tournament.
        </p>
      </Section>

      <Section title="Children">
        <p>
          Nukkad is for people aged 18 and over. Please don&apos;t create an account if you are under 18. If a parent or guardian thinks their child has given us personal data,
          contact us and we will delete it.
        </p>
      </Section>

      <Section title="Security">
        <p>
          Data travels over HTTPS. Business accounts are protected with a PIN as well as the login. No system is perfect: if we ever find a breach that affects your data,
          we will tell you and the Data Protection Board of India as the law requires.
        </p>
      </Section>

      <Section title="Questions and complaints">
        <p>Write to {grievanceWho()} using the details below. If you are not satisfied with our answer, you can complain to the Data Protection Board of India.</p>
        <ContactLines />
        <p>
          See also our <Link href="/terms">Terms</Link> and <Link href="/refund">refund and cancellation policy</Link>.
        </p>
      </Section>

      <Section title="Changes to this policy">
        <p>If we change what we collect or why, we will update this page and its date, and tell logged-in users in the app before the change applies.</p>
      </Section>
    </LegalPage>
  );
}
