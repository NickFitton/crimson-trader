"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconCompass, IconHome } from "@tabler/icons-react";
import { tools } from "./tools";

export function Navigation() {
  const pathname = usePathname();
  return (
    <header className="h-[var(--header-height)] border-b border-primary/35 bg-background">
      <div className="mx-auto flex h-full max-w-7xl flex-col items-center justify-end px-2 md:flex-row md:justify-between md:px-8">
        <Link href="/" className="flex items-center gap-2 font-heading text-xl font-semibold">
          <IconCompass stroke={1.4} className="size-8 text-primary" />
          Crimson Trader
        </Link>
        <nav
          aria-label="Main"
          className="flex h-12 w-full justify-evenly md:h-full md:w-auto md:gap-3"
        >
          {[{ href: "/", name: "Home", icon: IconHome }, ...tools].map(
            ({ href, name, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                aria-current={pathname === href ? "page" : undefined}
                className="flex items-center gap-2 border-b-2 border-transparent px-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:border-primary aria-[current=page]:bg-gradient-to-t aria-[current=page]:from-primary/15 aria-[current=page]:text-primary md:px-4 md:text-base"
              >
                <Icon className="hidden size-4 min-[520px]:block" />
                {name}
              </Link>
            ),
          )}
        </nav>
      </div>
    </header>
  );
}
