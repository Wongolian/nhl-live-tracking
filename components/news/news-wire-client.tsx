"use client";
import { useQueryValue } from "@/lib/use-query-value";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { LocalDateTime } from "@/components/ui/local-date-time";
import { TeamLogoBadge } from "@/components/ui/team-logo-badge";
import { SegmentedControl } from "@/components/ui/segmented-control";
import type { EspnTransactionItem, LeagueNewsItem } from "@/lib/espn/nhl";

const sections = ["Headlines", "Transactions"].map((value) => ({
  value,
  label: value,
}));
const sources = ["All", "NHL.com", "ESPN"];
const categories = [
  "All",
  "Trade",
  "Injury",
  "Recall",
  "Waivers",
  "Signing",
  "Roster",
];

export function Story({
  story,
  brief = false,
}: {
  story: LeagueNewsItem;
  brief?: boolean;
}) {
  return (
    <a
      className="story"
      href={story.url}
      target="_blank"
      rel="noopener noreferrer"
    >
      {story.imageUrl && (
        <Image
          unoptimized
          src={story.imageUrl}
          alt=""
          width={540}
          height={304}
        />
      )}
      <div>
        <small>
          {story.source} &nbsp; / &nbsp;{" "}
          <LocalDateTime
            iso={story.published}
            options={{
              month: "short",
              day: "numeric",
              hour: "numeric",
              minute: "2-digit",
            }}
          />
          <ArrowUpRight size={16} />
        </small>
        <h3>{story.headline}</h3>
        {!brief && <p>{story.summary}</p>}
      </div>
    </a>
  );
}

export function Move({ item }: { item: EspnTransactionItem }) {
  const code = item.teamAbbrev;
  return (
    <article className="move">
      {code && (
        <Link aria-label={item.teamName} href={"/teams/" + code}>
          <TeamLogoBadge abbrev={code} size="md" />
        </Link>
      )}
      <div>
        <small>
          {item.teamName} &nbsp; / &nbsp; {item.category}{" "}
          <LocalDateTime
            iso={item.date}
            options={{ month: "short", day: "numeric" }}
          />
        </small>
        <p>{item.description}</p>
      </div>
    </article>
  );
}

export function NewsWireClient({
  news,
  transactions,
}: {
  news: LeagueNewsItem[];
  transactions: EspnTransactionItem[];
}) {
  const [section, select] = useQueryValue("section", "Headlines", value => sections.some(s => s.value === value));
  const [filter, setFilter] = useQueryValue("filter", "All", value => (section === "Headlines" ? sources : categories).includes(value));
  const [query, search] = useState("");
  const headlines = section === "Headlines";
  function matches(label: string, text: string) {
    return (
      (filter === "All" || filter.toLowerCase() === label.toLowerCase()) &&
      text.toLowerCase().includes(query.toLowerCase().trim())
    );
  }
  const stories = news.filter((n) =>
    matches(n.source, [n.headline, n.summary, ...(n.tags ?? [])].join(" ")),
  );
  const moves = transactions.filter((t) =>
    matches(t.category, [t.teamName, t.teamAbbrev, t.description].join(" ")),
  );
  return (
    <div className="wrap flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="mr-auto">League Wire</h1>
        <SegmentedControl
          ariaLabel="Coverage"
          value={section}
          options={sections}
          onValueChange={(next) => {
            select(next);
            setFilter("All");
            search("");
          }}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Input
          type="search"
          value={query}
          onChange={(e) => search(e.target.value)}
          aria-label="Search coverage"
          placeholder={"Search " + section.toLowerCase()}
          className="sm:max-w-72"
        />
        <div className="filters no-scrollbar">
          {(headlines ? sources : categories).map((name) => (
            <button
              key={name}
              aria-pressed={filter === name}
              onClick={() => setFilter(name)}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      {!(headlines ? stories : moves).length ? (
        <p>No matching {section.toLowerCase()}.</p>
      ) : headlines ? (
        <div className="stories">
          {stories.map((n) => (
            <Story key={n.id} story={n} />
          ))}
        </div>
      ) : (
        <Card>
          {moves.map((t) => (
            <Move key={t.id} item={t} />
          ))}
        </Card>
      )}
    </div>
  );
}
