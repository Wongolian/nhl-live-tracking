export interface NavItem {
  label: string;
  shortLabel?: string;
  href: string;
  exact?: boolean;
  secondary?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  {
    label: "Scores",
    href: "/",
    exact: true,
  },
  {
    label: "Multi-View",
    shortLabel: "Multi",
    href: "/multiview",
  },
  {
    label: "Watchlist",
    href: "/watchlist",
    secondary: true,
  },
  {
    label: "Standings",
    href: "/standings",
  },
  {
    label: "Leaders",
    href: "/leaders",
  },
  {
    label: "EDGE",
    href: "/edge",
  },
  {
    label: "Teams",
    href: "/teams",
  },
  {
    label: "Compare",
    href: "/compare",
    secondary: true,
  },
  {
    label: "Playoffs",
    href: "/playoffs",
    secondary: true,
  },
];
