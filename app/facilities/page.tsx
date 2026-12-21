import Link from "next/link";
import { IconArrowLeft } from "@tabler/icons-react";
import { FacilityMatrix } from "./FacilityMatrix";

export const metadata = { title: "Facilities | Crimson Trader" };

export default function FacilitiesPage() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-8 sm:py-10">
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <IconArrowLeft size={16} />
        Crimson Trader
      </Link>
      <h1 className="mt-5 text-3xl font-semibold tracking-tight">Facilities</h1>
      <p className="mt-1 mb-6 text-sm text-muted-foreground">
        Find your facility’s unique bonus in Manage Goods. Follow its column from the top, one good
        per selling slot.
      </p>
      <FacilityMatrix />
    </main>
  );
}
