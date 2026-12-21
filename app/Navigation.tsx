"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconCompass, IconHome } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { tools } from "./tools";

export function Navigation() {
  const pathname = usePathname();
  return (
    <header className="h-[var(--header-height)] border-b bg-card">
      <div className="mx-auto flex h-full max-w-7xl flex-col items-center justify-center gap-1 px-2 md:flex-row md:justify-between md:px-8">
        <Link href="/" className="flex items-center gap-2 text-xl font-semibold tracking-tight">
          <IconCompass className="size-7 text-primary" />
          Crimson Trader
        </Link>
        <nav aria-label="Main" className="flex w-full justify-evenly md:w-auto md:gap-1">
          {[{ href: "/", name: "Home", icon: IconHome }, ...tools].map(
            ({ href, name, icon: Icon }) => (
              <Button
                key={href}
                asChild
                variant="ghost"
                className="h-10 gap-2 rounded-lg px-1 text-xs text-muted-foreground aria-[current=page]:bg-orange-50 aria-[current=page]:text-orange-900 min-[370px]:px-2 min-[440px]:text-sm md:px-4"
              >
                <Link href={href} aria-current={pathname === href ? "page" : undefined}>
                  <Icon className="hidden size-4 min-[520px]:block" />
                  {name}
                </Link>
              </Button>
            ),
          )}
        </nav>
      </div>
    </header>
  );
}
