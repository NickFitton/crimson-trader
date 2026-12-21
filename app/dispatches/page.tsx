import Link from "next/link";
import { IconArrowLeft } from "@tabler/icons-react";
import Planner from "./Planner";
export const metadata = { title: "Dispatches | Crimson Trader" };

export default function DispatchesPage() {
  return (
    <main className="mx-auto min-w-0 w-full max-w-7xl px-4 py-6 sm:px-8 sm:py-10">
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <IconArrowLeft size={16} /> Crimson Trader
      </Link>
      <h1 className="mt-5 text-3xl font-semibold tracking-tight">Dispatches</h1>
      <p className="mt-1 mb-6 text-sm text-muted-foreground">
        Choose your intended dispatches. We’ll add missions to cover their resource costs.
      </p>
      <Planner />
      <p className="mt-5 text-xs text-muted-foreground">
        Base costs and rewards from{" "}
        <a
          className="underline"
          href="https://docs.google.com/spreadsheets/d/1kbifXJFNE1OuG9TO4CbD2uCTL59Vlz7h-Ax8TwWkamg/edit"
        >
          Casiell89’s community dispatch sheet
        </a>
        . Unlocks, crew bonuses and patch changes may vary.
      </p>
    </main>
  );
}
