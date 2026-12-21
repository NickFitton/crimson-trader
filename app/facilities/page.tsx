import { IconBuildingStore } from "@tabler/icons-react";
import { FacilityMatrix } from "./FacilityMatrix";

export const metadata = { title: "Facilities | Crimson Trader" };

export default function FacilitiesPage() {
  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-8 sm:py-10">
      <h1 className="flex items-center gap-3 text-3xl font-semibold tracking-tight">
        <IconBuildingStore className="size-10 rounded-xl bg-orange-50 p-2 text-primary" />
        Facilities
      </h1>
      <p className="mt-3 mb-6 text-sm text-muted-foreground">
        Find your facility’s unique bonus in Manage Goods. Follow its column from the top, one good
        per selling slot.
      </p>
      <section className="rounded-xl border bg-card p-3 shadow-sm sm:p-5">
        <FacilityMatrix />
      </section>
    </main>
  );
}
