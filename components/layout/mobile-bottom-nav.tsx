"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutGrid,
  PanelsTopLeft,
  Star,
  Trophy,
  Newspaper,
} from "lucide-react";
import { useWatchlist } from "@/lib/watchlist";

const items = [
  { href: "/", label: "Scores", Icon: LayoutGrid },
  { href: "/multiview", label: "Multi", Icon: PanelsTopLeft },
  { href: "/fantasy", label: "Fantasy", Icon: Star },
  { href: "/standings", label: "Standings", Icon: Trophy },
  { href: "/news", label: "News", Icon: Newspaper },
];
export function MobileBottomNav() {
  const path = usePathname();
  const count = useWatchlist().length;
  return (
    <nav className="dock" aria-label="Mobile navigation">
      {items.map(({ href, Icon, label }) => (
        <Link
          key={href}
          href={href}
          prefetch={false}
          aria-current={path === href ? "page" : undefined}
        >
          <Icon size={18} />
          {label}
          {href === "/fantasy" && count > 0 && <small>{count}</small>}
        </Link>
      ))}
    </nav>
  );
}
