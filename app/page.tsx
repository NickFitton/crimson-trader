import type { Metadata } from "next";
import TraderApp from "./TraderApp";
import { description, siteUrl, title } from "./site";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: siteUrl },
  openGraph: {
    type: "website",
    siteName: "Crimson Trader",
    url: siteUrl,
    title,
    description,
  },
  twitter: { card: "summary", title, description },
};

export default function Home() {
  return (
    <>
      <header className="sr-only">
        <h1>Crimson Desert trade route planner and map</h1>
        <p>{description}</p>
      </header>
      <TraderApp />
    </>
  );
}
