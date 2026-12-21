import { ThemeToggle } from "@/components/ThemeToggle";
import { ReactNode } from "react";

export function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b">
        <div className="container flex h-16 items-center justify-between">
          <a href="/" className="text-lg font-semibold tracking-tight">
            aonicast
          </a>
          <ThemeToggle />
        </div>
      </header>
      <main className="grow">{children}</main>
    </div>
  );
}
