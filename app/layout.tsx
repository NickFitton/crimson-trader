import "@fontsource-variable/cinzel";
import "@fontsource-variable/source-sans-3";
import "./globals.css";

import { TooltipProvider } from "@/components/ui/tooltip";
import { Navigation } from "./Navigation";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark h-full antialiased">
      <body className="min-h-full flex flex-col [--header-height:5.5rem] md:[--header-height:4.5rem]">
        <Navigation />
        <TooltipProvider>{children}</TooltipProvider>
      </body>
    </html>
  );
}
