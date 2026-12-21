import { ThemeToggle } from "@/components/ThemeToggle";
import { GitHubLogoIcon } from "@radix-ui/react-icons";
import { ReactNode } from "react";

const REPOSITORY = "https://github.com/solisjoaquin/aonicast";

export function Layout({
  onHome,
  children,
}: {
  onHome: () => void;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b">
        <div className="container flex h-16 items-center gap-2">
          <a
            href="/"
            onClick={(event) => {
              // Let the browser open new tabs and windows itself.
              if (event.metaKey || event.ctrlKey || event.shiftKey) return;
              event.preventDefault();
              onHome();
            }}
            className="mr-auto flex items-center gap-2.5 rounded-sm text-lg font-semibold tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background"
          >
            <Logo />
            aonicast
          </a>
          <a
            href={REPOSITORY}
            target="_blank"
            rel="noreferrer"
            aria-label="Source code on GitHub"
            className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <GitHubLogoIcon />
          </a>
          <ThemeToggle />
        </div>
      </header>
      <main className="grow">{children}</main>
      <footer className="border-t">
        <p className="container py-8 text-sm text-muted-foreground">
          Built for{" "}
          <FooterLink href="https://buildbreak.sh">Build Break</FooterLink> with{" "}
          <FooterLink href="https://www.convex.dev">Convex</FooterLink>,{" "}
          <FooterLink href="https://firecrawl.dev">Firecrawl</FooterLink> and{" "}
          <FooterLink href="https://www.assemblyai.com">AssemblyAI</FooterLink>.
        </p>
      </footer>
    </div>
  );
}

/** Two voices: the host's bars, then the cohost's. */
function Logo() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className="h-6 w-6">
      <path className="fill-foreground" d="M3 11h4v10H3zM10 4h4v24h-4z" />
      <path className="fill-voice" d="M18 8h4v16h-4zM25 12h4v8h-4z" />
    </svg>
  );
}

function FooterLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="underline underline-offset-4 hover:text-foreground"
    >
      {children}
    </a>
  );
}
