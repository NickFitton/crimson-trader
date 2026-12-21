import Link from "next/link";
import { IconArrowRight, IconNorthStar } from "@tabler/icons-react";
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
    <main className="relative isolate flex-1">
      <div className="absolute inset-x-0 top-0 -z-10 h-[310px] bg-[url('/pywel.webp')] bg-cover bg-[position:95%_center] mask-b-from-32% max-md:mask-b-to-85% md:h-[36vw] md:min-h-96 md:bg-center md:mask-b-from-60%" />
      <div className="mx-auto max-w-7xl px-4 pb-10 sm:px-8">
        <div className="pt-40 pb-6 text-center text-shadow-lg text-shadow-black md:flex md:h-[clamp(310px,27vw,510px)] md:flex-col md:justify-center md:py-0 md:text-left">
          <div className="flex items-center justify-center gap-3 text-xs font-semibold tracking-[.28em] text-primary uppercase md:justify-start md:text-sm">
            <IconNorthStar size={19} />
            Crimson Desert
            <span className="h-px w-16 bg-linear-to-r from-primary to-transparent max-md:hidden" />
          </div>
          <h1 className="mt-3 text-[clamp(1.85rem,8vw,3rem)] leading-tight font-semibold md:text-[5vw] xl:text-7xl">
            Crimson Trader
          </h1>
          <p className="mt-2 text-balance text-stone-200 md:text-lg lg:text-xl">
            Plan your routes, stock your facilities and send out crews.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-3 lg:gap-6">
          {tools.map(({ href, icon: Icon, name, description, details, action }) => (
            <Link
              key={href}
              href={href}
              className="group relative flex flex-col border border-primary/45 bg-linear-to-br from-[#282924] via-card to-[#161819] p-5 shadow-xl outline outline-primary/10 -outline-offset-5 transition hover:border-primary focus-visible:ring-2 focus-visible:ring-primary lg:p-8"
            >
              <div className="flex items-center gap-4">
                <span className="grid size-10 shrink-0 place-items-center border border-primary/60 bg-black/20 text-primary rotate-45 mx-2 lg:size-12">
                  <Icon className="-rotate-45 size-6 lg:size-7" stroke={1.5} />
                </span>
                <h2 className="text-xl font-semibold lg:text-2xl">{name}</h2>
                <IconArrowRight className="ml-auto text-primary md:hidden" />
              </div>
              <p className="mt-4 grow text-muted-foreground md:mt-6 lg:text-lg lg:leading-6">
                {description}
              </p>
              <ul className="my-6 hidden space-y-2 border-t border-primary/25 pt-5 text-stone-300 md:block">
                {details.map((item) => (
                  <li key={item} className="flex items-center gap-3">
                    <span className="size-1.5 shrink-0 rotate-45 bg-primary" />
                    {item}
                  </li>
                ))}
              </ul>
              <span className="hidden items-center justify-between border border-[#ad7050] bg-linear-to-b from-[#852f28] to-[#571b19] px-4 py-3 font-heading text-sm font-semibold tracking-wide shadow-md transition group-hover:brightness-125 md:flex">
                {action}
                <IconArrowRight size={18} className="text-primary" />
              </span>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
