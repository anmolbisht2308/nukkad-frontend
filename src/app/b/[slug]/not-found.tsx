"use client";

import { useParams } from "next/navigation";
import { MissingBusiness } from "@/components/business/MissingBusiness";

/** Shown when the page itself calls notFound() (the proxy usually answers first with a real 404). */
export default function BusinessNotFound() {
  const { slug } = useParams<{ slug: string }>();
  return <MissingBusiness slug={slug} />;
}
