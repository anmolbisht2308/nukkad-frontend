import Link from "next/link";
import type { ReactNode } from "react";
import { CONTACT, POLICY_UPDATED, SITE_HOST } from "@/lib/site";

/* Plain, readable policy pages: one column, short sections, real headings for screen readers. */

export function LegalPage({ title, intro, children }: { title: string; intro: ReactNode; children: ReactNode }) {
  return (
    <main className="page-narrow">
      <p className="eyebrow mb-1">Last updated {POLICY_UPDATED}</p>
      <h1 className="page-title">{title}</h1>
      <div className="mt-3 text-lg text-ink-2">{intro}</div>
      <div className="mt-8 space-y-8 text-base leading-relaxed text-ink-2 [&_a]:font-medium [&_a]:text-accent-ink [&_a]:underline [&_a]:underline-offset-4 [&_li]:mt-1.5 [&_strong]:text-ink [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:pl-5">
        {children}
      </div>
      <nav aria-label="Policies" className="mt-12 flex flex-wrap gap-x-5 gap-y-2 border-t border-line pt-6 text-sm">
        <Link href="/privacy" className="link">Privacy</Link>
        <Link href="/terms" className="link">Terms</Link>
        <Link href="/refund" className="link">Refunds &amp; cancellations</Link>
        <Link href="/contact" className="link">Contact</Link>
      </nav>
    </main>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return (
    <section aria-labelledby={id} className="scroll-mt-24">
      <h2 id={id} className="section-title">{title}</h2>
      <div className="mt-2 space-y-3">{children}</div>
    </section>
  );
}

const waLink = (n: string) => `https://wa.me/91${n.replace(/\D/g, "").slice(-10)}`;

/** How to reach us: the email and WhatsApp from CONTACT, or a neutral line while they are not set. */
export function ContactLines() {
  const { supportEmail, supportWhatsApp } = CONTACT;
  if (!supportEmail && !supportWhatsApp)
    return (
      <p>
        Our support email and WhatsApp number will be listed here before launch. Until then, Nukkad is run from{" "}
        <a href={`https://${SITE_HOST}`}>{SITE_HOST}</a>.
      </p>
    );
  return (
    <ul>
      {supportEmail && (
        <li>
          Email: <a href={`mailto:${supportEmail}`}>{supportEmail}</a>
        </li>
      )}
      {supportWhatsApp && (
        <li>
          WhatsApp: <a href={waLink(supportWhatsApp)} target="_blank" rel="noreferrer">+91 {supportWhatsApp.replace(/\D/g, "").slice(-10)}</a>
        </li>
      )}
    </ul>
  );
}

/** "the grievance officer, <name>," or a role-only line while no name is set. */
export const grievanceWho = () => (CONTACT.grievanceOfficer ? `our grievance officer, ${CONTACT.grievanceOfficer}` : "our grievance officer");

export const operatorName = () => CONTACT.operator || "the Nukkad team";
