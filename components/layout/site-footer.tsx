import Link from "next/link";
import { NAV_ITEMS } from "./nav-config";

export function SiteFooter() {
  return (
    <footer className="mt-12 border-t bg-card">
      <div className="wrap flex flex-wrap items-center justify-between gap-5 py-8 text-xs text-muted-foreground">
        <p>
          <strong className="text-foreground">Overtime</strong> &nbsp; / &nbsp;
          Data from NHL and ESPN
        </p>
        <nav className="flex flex-wrap gap-4" aria-label="Explore">
          {NAV_ITEMS.map((item) => (
            <Link prefetch={false} key={item.href} href={item.href}>
              {item.label}
            </Link>
          ))}
          <Link prefetch={false} href="/widget">
            Widget
          </Link>
        </nav>
      </div>
    </footer>
  );
}
