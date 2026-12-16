import Link from "next/link";
import { Radio } from "lucide-react";

const FOOTER_LINKS = [
  { label: "iCUE Widget", href: "/widget" },
  { label: "Multi-View", href: "/multiview" },
  { label: "NHL EDGE", href: "/edge" },
  { label: "Playoffs", href: "/playoffs" },
  { label: "Fantasy Hub", href: "/fantasy" },
] as const;

export function SiteFooter() {
  return (
    <footer className="mt-10 border-t border-border/70 bg-card/60">
      <div className="mx-auto flex w-full max-w-440 flex-col gap-3 px-3 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-5 lg:px-6">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
            <Radio className="size-3.5 text-primary" aria-hidden="true" />
            NHL Live
          </span>
          <span aria-hidden="true" className="text-border">
            •
          </span>
          <span>
            Live stats via NHL &amp; ESPN public APIs • Updates automatically
          </span>
        </div>

        <nav
          aria-label="Footer quick links"
          className="flex flex-wrap items-center gap-x-4 gap-y-1.5"
        >
          {FOOTER_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              {link.label}
            </Link>
          ))}
          <span className="hidden items-center gap-1 text-[0.6875rem] text-muted-foreground/80 md:inline-flex">
            Quick Jump:
            <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[0.625rem] font-medium text-foreground">
              ⌘K
            </kbd>
          </span>
        </nav>
      </div>
    </footer>
  );
}
