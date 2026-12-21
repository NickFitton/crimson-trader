import { IconFlag } from "@tabler/icons-react";
import Planner from "./RepeatPlanner";
export const metadata = { title: "Dispatches | Crimson Trader" };

export default function DispatchesPage() {
  return (
    <main className="mx-auto min-w-0 w-full max-w-7xl px-4 py-6 sm:px-8 sm:py-10">
      <h1 className="flex items-center gap-3 text-3xl font-semibold tracking-tight">
        <IconFlag className="size-10 rounded-xl bg-accent p-2 text-primary" />
        Dispatches
      </h1>
      <p className="mt-3 mb-6 text-sm text-muted-foreground">
        Build a setup that runs continuously. Check your crew and starting stock, then choose Repeat
        Mission in game for each eligible dispatch.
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
