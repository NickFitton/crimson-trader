import { SidebarProvider } from "@/components/ui/sidebar";
import type { Metadata } from "next";
import TraderApp from "../TraderApp";
import { description, siteUrl, title } from "../site";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: siteUrl + "trade" },
  openGraph: {
    type: "website",
    siteName: "Crimson Trader",
    url: siteUrl + "trade",
    title,
    description,
  },
  twitter: { card: "summary", title, description },
};

export default function TradePage() {
  return (
    <main>
      <SidebarProvider className="min-h-0 h-[calc(100dvh-var(--header-height))]">
        <header className="sr-only">
          <h1>Crimson Desert trade route planner and map</h1>
          <p>{description}</p>
        </header>
        <TraderApp />
      </SidebarProvider>
    </main>
  );
}
