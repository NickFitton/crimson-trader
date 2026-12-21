import { cn } from "@/lib/utils";
import Link from "next/link";
import { IconArrowRight, IconNorthStar } from "@tabler/icons-react";
import { buttonVariants } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { siteUrl } from "./site";
import { tools } from "./tools";

export const metadata = {
  title: "Crimson Trader | Crimson Desert planning tools",
  description:
    "Plan wagon routes, choose goods for your facilities and organize dispatch missions in Crimson Desert.",
  alternates: { canonical: siteUrl },
};

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-5 sm:px-8 sm:py-10">
      <div className="relative isolate overflow-hidden rounded-2xl bg-stone-900 px-6 py-6 text-white sm:px-12 sm:py-16">
        <div className="absolute inset-0 -z-10 bg-[url('/cdfullsizemap.webp')] bg-cover bg-position-[center_68%] opacity-75 sepia-50" />
        <div className="absolute inset-0 -z-10 bg-linear-to-r from-stone-950 via-stone-950/65 to-stone-950/30" />
        <div className="flex items-center gap-2 text-xs font-semibold tracking-[.2em] text-orange-200 uppercase">
          <IconNorthStar size={18} />
          Crimson Desert
        </div>
        <h1 className="mt-4 text-4xl font-semibold tracking-tight sm:text-6xl">Crimson Trader</h1>
        <p className="mt-3 text-stone-100 sm:text-lg">
          Plan your routes, stock your facilities and send out crews.
        </p>
      </div>
      <div className="mt-5 grid gap-3 md:gap-5 md:grid-cols-3 sm:mt-7">
        {tools.map(({ href, icon: Icon, name, description, details, action }) => (
          <Link
            key={href}
            href={href}
            className="group flex flex-col rounded-2xl border bg-card p-4 md:p-6 shadow-xs transition hover:border-primary/50 hover:shadow-md focus-visible:ring-2 focus-visible:ring-primary lg:p-8"
          >
            <div className="flex items-center gap-3 md:flex-col md:items-start lg:flex-row lg:items-center">
              <span className="rounded-xl bg-orange-50 p-2 md:p-3 text-primary">
                <Icon size={26} stroke={1.7} />
              </span>
              <h2 className="text-xl md:text-2xl font-semibold tracking-tight">{name}</h2>
              <IconArrowRight className="ml-auto text-primary md:hidden" />
            </div>
            <p className="mt-2 text-sm md:text-base md:mt-4 grow text-muted-foreground">
              {description}
            </p>
            <Separator className="my-5 hidden md:block" />
            <ul className="hidden md:block mb-7 space-y-2 text-sm">
              {details.map((item) => (
                <li key={item} className="flex items-center gap-3">
                  <span className="size-1.5 shrink-0 rotate-45 bg-primary/70" />
                  {item}
                </li>
              ))}
            </ul>
            <span
              className={cn(
                buttonVariants(),
                "hidden md:inline-flex h-11 justify-between rounded-lg px-4 text-sm group-hover:bg-orange-900",
              )}
            >
              {action}
              <IconArrowRight />
            </span>
          </Link>
        ))}
      </div>
    </main>
  );
}
