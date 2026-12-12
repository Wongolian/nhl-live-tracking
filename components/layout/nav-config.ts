export interface NavItem {
  label: string;
  shortLabel?: string;
  description?: string;
  href: string;
  exact?: boolean;
}

export interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
}

export type TopNavEntry =
  | { kind: "link"; item: NavItem }
  | { kind: "group"; group: NavGroup };

export const TOP_NAV_ENTRIES: TopNavEntry[] = [
  {
    kind: "link",
    item: {
      label: "Scores",
      href: "/",
      exact: true,
    },
  },
  {
    kind: "group",
    group: {
      id: "league",
      label: "League",
      items: [
        {
          label: "Standings",
          description: "Division, conference & wild card race",
          href: "/standings",
        },
        {
          label: "Teams",
          description: "All 32 clubs, rosters & injury reports",
          href: "/teams",
        },
        {
          label: "Playoffs",
          description: "Playoff bracket & series tracker",
          href: "/playoffs",
        },
        {
          label: "News & Wire",
          description: "NHL transactions & league headlines",
          href: "/news",
        },
      ],
    },
  },
  {
    kind: "group",
    group: {
      id: "stats",
      label: "Stats",
      items: [
        {
          label: "Leaders",
          description: "Goals, points, wins & save % leaders",
          href: "/leaders",
        },
        {
          label: "NHL EDGE",
          description: "Skating speed, shot speed & zone time",
          href: "/edge",
        },
        {
          label: "Compare",
          description: "Head-to-head players & teams",
          href: "/compare",
        },
      ],
    },
  },
  {
    kind: "link",
    item: {
      label: "Fantasy",
      href: "/fantasy",
    },
  },
  {
    kind: "link",
    item: {
      label: "Multi-View",
      shortLabel: "Multi-View",
      href: "/multiview",
    },
  },
];

export const NAV_ITEMS: NavItem[] = TOP_NAV_ENTRIES.flatMap((entry) =>
  entry.kind === "link" ? [entry.item] : entry.group.items
);
