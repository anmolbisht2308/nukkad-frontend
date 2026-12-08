import Landing from "@/components/landing/Landing";
import { BRAND } from "@/lib/brand";
import type { Metadata } from "next";
import { pageMeta, SITE_DESCRIPTION, SITE_TITLE, SITE_URL } from "@/lib/site";

export const metadata: Metadata = pageMeta({ title: { absolute: SITE_TITLE }, description: SITE_DESCRIPTION, path: "/" });

/** Tells search engines this site *is* "Nukkad Bareilly" (the name is shared with several local shops). */
function StructuredData() {
  const org = { "@type": "Organization", "@id": `${SITE_URL}/#org`, name: BRAND.name, alternateName: [`${BRAND.name} ${BRAND.city}`, "नुक्कड़", "नुक्कड़ बरेली"], url: SITE_URL, logo: `${SITE_URL}/icons/512`, areaServed: { "@type": "City", name: BRAND.city, containedInPlace: { "@type": "State", name: "Uttar Pradesh" } } };
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebSite", "@id": `${SITE_URL}/#website`, name: `${BRAND.name} ${BRAND.city}`, alternateName: [BRAND.name, "नुक्कड़ बरेली", "Nukkad app"], url: SITE_URL, inLanguage: ["en-IN", "hi-IN"], publisher: { "@id": `${SITE_URL}/#org` } },
      org,
      { "@type": "WebApplication", name: `${BRAND.name} ${BRAND.city}`, url: SITE_URL, applicationCategory: "LifestyleApplication", operatingSystem: "Any (web)", description: SITE_DESCRIPTION, offers: { "@type": "Offer", price: 0, priceCurrency: "INR" }, provider: { "@id": `${SITE_URL}/#org` } },
    ],
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

export default function Home() {
  return (
    <>
      <StructuredData />
      <Landing />
    </>
  );
}
