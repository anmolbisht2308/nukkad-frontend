import type { Metadata } from "next";
import HostConsole from "@/components/host/HostConsole";

export const metadata: Metadata = { title: `Organiser console`, robots: { index: false } };

export default function HostPage() {
  return <HostConsole />;
}
