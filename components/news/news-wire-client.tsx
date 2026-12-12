"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeftRight,
  ExternalLink,
  Newspaper,
  Search,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { LocalDateTime } from "@/components/ui/local-date-time";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TeamLogoBadge } from "@/components/ui/team-logo-badge";
import type {
  EspnTransactionItem,
  LeagueNewsItem,
  TransactionCategory,
} from "@/lib/espn/nhl";
import { getTeamBarColor, getTeamLogoUrl } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";

const CATEGORY_LABELS: Record<TransactionCategory, string> = {
  trade: "Trade",
  injury: "IR / Injury",
  recall: "Recall / AHL",
  waivers: "Waivers",
  signing: "Signing",
  roster: "Roster",
};

const CATEGORY_STYLES: Record<TransactionCategory, string> = {
  trade: "border-primary/40 bg-primary/10 text-primary",
  injury: "border-destructive/40 bg-destructive/10 text-destructive",
  recall: "border-emerald-500/35 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  waivers: "border-amber-500/35 bg-amber-500/10 text-amber-600 dark:text-amber-400",
  signing: "border-sky-500/35 bg-sky-500/10 text-sky-600 dark:text-sky-400",
  roster: "border-border bg-muted/60 text-muted-foreground",
};

const DATE_FMT: Intl.DateTimeFormatOptions = {
  month: "short",
  day: "numeric",
};

const NEWS_DATE_FMT: Intl.DateTimeFormatOptions = {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
};

interface NewsWireClientProps {
  transactions: EspnTransactionItem[];
  news: LeagueNewsItem[];
}

export function NewsWireClient({ transactions, news }: NewsWireClientProps) {
  const isDark = useIsDarkTheme();
  const [txCategory, setTxCategory] = useState<TransactionCategory | "all">(
    "all"
  );
  const [txQuery, setTxQuery] = useState("");
  const [newsSource, setNewsSource] = useState<"all" | "NHL.com" | "ESPN">(
    "all"
  );

  const filteredTransactions = useMemo(() => {
    const q = txQuery.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (txCategory !== "all" && tx.category !== txCategory) return false;
      if (!q) return true;
      return (
        tx.description.toLowerCase().includes(q) ||
        tx.teamName.toLowerCase().includes(q) ||
        (tx.teamAbbrev?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [transactions, txCategory, txQuery]);

  const filteredNews = useMemo(() => {
    if (newsSource === "all") return news;
    return news.filter((item) => item.source === newsSource);
  }, [news, newsSource]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: transactions.length };
    for (const tx of transactions) {
      counts[tx.category] = (counts[tx.category] ?? 0) + 1;
    }
    return counts;
  }, [transactions]);

  return (
    <div className="mx-auto w-full max-w-360 space-y-6 px-3 sm:px-5 lg:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            NHL News & Transactions Wire
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Latest league-wide roster moves, recalls, waivers, and headlines from
            NHL.com & ESPN.
          </p>
        </div>
      </div>

      <Tabs defaultValue="transactions" className="space-y-4">
        <TabsList>
          <TabsTrigger value="transactions" className="gap-1.5">
            <ArrowLeftRight className="size-3.5" />
            Transactions Wire
            <Badge
              variant="secondary"
              className="ml-0.5 h-4 px-1.5 text-[0.625rem] tabular-nums"
            >
              {transactions.length}
            </Badge>
          </TabsTrigger>
          <TabsTrigger value="news" className="gap-1.5">
            <Newspaper className="size-3.5" />
            League News
            <Badge
              variant="secondary"
              className="ml-0.5 h-4 px-1.5 text-[0.625rem] tabular-nums"
            >
              {news.length}
            </Badge>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="transactions" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  "all",
                  "injury",
                  "recall",
                  "waivers",
                  "trade",
                  "signing",
                  "roster",
                ] as const
              ).map((cat) => {
                const count = categoryCounts[cat] ?? 0;
                if (cat !== "all" && count === 0) return null;
                const active = txCategory === cat;
                return (
                  <Button
                    key={cat}
                    type="button"
                    size="sm"
                    variant={active ? "default" : "outline"}
                    className="h-7 px-2.5 text-xs"
                    onClick={() => setTxCategory(cat)}
                  >
                    {cat === "all" ? "All moves" : CATEGORY_LABELS[cat]}
                    <span className="ml-1 opacity-75 tabular-nums">
                      ({count})
                    </span>
                  </Button>
                );
              })}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={txQuery}
                onChange={(e) => setTxQuery(e.target.value)}
                placeholder="Filter by player or team..."
                className="h-8 pl-8 text-xs"
              />
            </div>
          </div>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold">
                Recent Roster Moves
              </CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-border p-0">
              {filteredTransactions.length === 0 ? (
                <Empty className="py-10">
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <ArrowLeftRight />
                    </EmptyMedia>
                    <EmptyTitle>No matching transactions</EmptyTitle>
                    <EmptyDescription>
                      Try clearing your search or selecting another move type.
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                filteredTransactions.map((tx) => {
                  const logo = tx.teamAbbrev
                    ? getTeamLogoUrl(tx.teamAbbrev, isDark ? "dark" : "light")
                    : null;
                  const accentColor = tx.teamAbbrev
                    ? getTeamBarColor(tx.teamAbbrev, isDark)
                    : null;
                  return (
                    <div
                      key={tx.id}
                      className="flex flex-wrap items-start justify-between gap-3 px-4 py-3 sm:flex-nowrap sm:items-center sm:px-5"
                    >
                      <div className="flex min-w-0 items-start gap-3 sm:items-center">
                        {tx.teamAbbrev && logo ? (
                          <Link
                            href={`/teams/${tx.teamAbbrev}`}
                            className="inline-flex h-9 w-21 shrink-0 items-center justify-center gap-1.5 rounded-lg border px-2 transition-colors hover:brightness-110"
                            style={
                              accentColor
                                ? {
                                    backgroundColor: `${accentColor}16`,
                                    borderColor: `${accentColor}40`,
                                  }
                                : undefined
                            }
                          >
                            <TeamLogoBadge
                              abbrev={tx.teamAbbrev}
                              logoUrl={logo}
                              size="xs"
                            />
                            <span className="text-xs font-bold leading-none tracking-tight tabular-nums text-foreground">
                              {tx.teamAbbrev}
                            </span>
                          </Link>
                        ) : (
                          <Badge
                            variant="secondary"
                            className="inline-flex h-9 w-21 shrink-0 items-center justify-center rounded-lg text-xs font-bold"
                          >
                            NHL
                          </Badge>
                        )}
                        <div className="min-w-0">
                          <p className="text-sm leading-snug text-foreground">
                            {tx.description}
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {tx.teamName}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
                        <Badge
                          variant="outline"
                          className={cn(
                            "text-[0.6875rem] font-semibold",
                            CATEGORY_STYLES[tx.category]
                          )}
                        >
                          {CATEGORY_LABELS[tx.category]}
                        </Badge>
                        {tx.date && (
                          <span className="text-xs tabular-nums text-muted-foreground">
                            <LocalDateTime
                              iso={tx.date}
                              options={DATE_FMT}
                              fallback=""
                            />
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="news" className="space-y-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {(["all", "NHL.com", "ESPN"] as const).map((src) => (
              <Button
                key={src}
                type="button"
                size="sm"
                variant={newsSource === src ? "default" : "outline"}
                className="h-7 px-2.5 text-xs"
                onClick={() => setNewsSource(src)}
              >
                {src === "all" ? "All Sources" : src}
              </Button>
            ))}
          </div>

          {filteredNews.length === 0 ? (
            <Empty className="border border-border bg-card">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Newspaper />
                </EmptyMedia>
                <EmptyTitle>No league stories available</EmptyTitle>
                <EmptyDescription>
                  Check back shortly for the latest NHL.com and ESPN headlines.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredNews.map((item) => (
                <a
                  key={item.id}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex flex-col overflow-hidden rounded-xl border border-border bg-card transition-colors hover:border-primary/40 hover:bg-accent/30"
                >
                  {item.imageUrl && (
                    <div className="relative aspect-video w-full overflow-hidden bg-muted">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.imageUrl}
                        alt={item.headline}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    </div>
                  )}
                  <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <Badge
                          variant={
                            item.source === "NHL.com" ? "default" : "secondary"
                          }
                          className="text-[0.625rem] font-semibold"
                        >
                          {item.source}
                        </Badge>
                        {item.published && (
                          <span className="text-[0.6875rem] tabular-nums text-muted-foreground">
                            <LocalDateTime
                              iso={item.published}
                              options={NEWS_DATE_FMT}
                              fallback=""
                            />
                          </span>
                        )}
                      </div>
                      <h2 className="line-clamp-2 text-sm font-semibold leading-snug text-foreground group-hover:text-primary">
                        {item.headline}
                      </h2>
                      {item.summary && (
                        <p className="line-clamp-3 text-xs leading-relaxed text-muted-foreground">
                          {item.summary}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1 text-xs font-medium text-primary">
                      <span>Read story</span>
                      <ExternalLink className="size-3.5" />
                    </div>
                  </div>
                </a>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
