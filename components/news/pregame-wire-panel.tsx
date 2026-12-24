"use client";

import Link from "next/link";
import useSWR from "swr";
import {
  ArrowLeftRight,
  ArrowRight,
  ExternalLink,
  Newspaper,
} from "lucide-react";
import type { LeagueWireResponse } from "@/app/api/wire/route";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LocalDateTime } from "@/components/ui/local-date-time";
import {
  LoadingRegion,
  WireRailSkeleton,
} from "@/components/ui/loading-skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { TeamLogoBadge } from "@/components/ui/team-logo-badge";
import type { TransactionCategory } from "@/lib/espn/nhl";
import { jsonFetcher } from "@/lib/fetcher";
import { getTeamBarColor, getTeamLogoUrl } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";

const CATEGORY_LABELS: Record<TransactionCategory, string> = {
  trade: "Trade",
  injury: "IR",
  recall: "Recall",
  waivers: "Waivers",
  signing: "Signing",
  roster: "Move",
};

const CATEGORY_STYLES: Record<TransactionCategory, string> = {
  trade: "border-primary/40 bg-primary/10 text-primary",
  injury: "border-destructive/40 bg-destructive/10 text-destructive",
  recall:
    "border-emerald-500/35 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  waivers:
    "border-amber-500/35 bg-amber-500/10 text-amber-600 dark:text-amber-400",
  signing: "border-sky-500/35 bg-sky-500/10 text-sky-600 dark:text-sky-400",
  roster: "border-border bg-muted/60 text-muted-foreground",
};

const SHORT_DATE: Intl.DateTimeFormatOptions = {
  month: "short",
  day: "numeric",
};

export function PreGameWirePanel({
  variant = "default",
}: {
  variant?: "default" | "rail";
}) {
  const isDark = useIsDarkTheme();
  const { data, isLoading } = useSWR<LeagueWireResponse>(
    "/api/wire?txLimit=8&newsLimit=7",
    jsonFetcher,
    {
      refreshInterval: 15 * 60 * 1000,
      revalidateOnFocus: true,
      dedupingInterval: 120_000,
    }
  );

  if (isLoading) {
    if (variant === "rail") {
      return <WireRailSkeleton />;
    }
    return (
      <LoadingRegion
        label="Loading league wire"
        className="mt-7 grid grid-cols-1 gap-4 lg:grid-cols-5"
      >
        <Skeleton className="h-72 rounded-xl lg:col-span-3" />
        <Skeleton className="h-72 rounded-xl lg:col-span-2" />
      </LoadingRegion>
    );
  }

  const transactions = data?.transactions ?? [];
  const news = data?.news ?? [];
  if (transactions.length === 0 && news.length === 0) return null;

  if (variant === "rail") {
    const leadStory = news.find((item) => item.imageUrl) ?? news[0] ?? null;
    const secondaryStories = news
      .filter((item) => item.id !== leadStory?.id)
      .slice(0, 3);

    return (
      <aside
        className="flex flex-col gap-6"
        aria-label="Headlines and transactions"
      >
        {news.length > 0 && (
          <section className="space-y-3" aria-label="Headlines">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold tracking-tight text-foreground">
                Headlines
              </h2>
              <Link
                href="/news"
                className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                All news
                <ArrowRight className="size-3" />
              </Link>
            </div>

            <Card className="overflow-hidden py-0">
              <CardContent className="divide-y divide-border p-0">
                {leadStory && (
                  <a
                    href={leadStory.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group block p-4 transition-colors hover:bg-accent/40"
                  >
                    {leadStory.imageUrl && (
                      <div className="mb-2.5 overflow-hidden rounded-lg bg-muted">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={leadStory.imageUrl}
                          alt=""
                          loading="lazy"
                          className="aspect-video w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                        />
                      </div>
                    )}
                    <div className="mb-1 flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      <span className="truncate">
                        {leadStory.source}
                        {leadStory.published ? " · " : ""}
                        {leadStory.published && (
                          <LocalDateTime
                            iso={leadStory.published}
                            options={SHORT_DATE}
                            fallback=""
                          />
                        )}
                      </span>
                      <ExternalLink className="size-3 shrink-0 opacity-70 transition-opacity group-hover:opacity-100" />
                    </div>
                    <p className="line-clamp-2 text-sm font-bold leading-snug text-foreground group-hover:text-primary">
                      {leadStory.headline}
                    </p>
                  </a>
                )}

                {secondaryStories.map((item) => (
                  <a
                    key={item.id}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-accent/40"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        <span>{item.source}</span>
                        {item.published && (
                          <>
                            <span aria-hidden="true">/</span>
                            <LocalDateTime
                              iso={item.published}
                              options={SHORT_DATE}
                              fallback=""
                            />
                          </>
                        )}
                      </div>
                      <p className="line-clamp-2 text-xs font-semibold leading-snug text-foreground group-hover:text-primary">
                        {item.headline}
                      </p>
                    </div>
                    {item.imageUrl ? (
                      <div className="h-12 w-16 shrink-0 overflow-hidden rounded-md bg-muted">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.imageUrl}
                          alt=""
                          loading="lazy"
                          className="size-full object-cover"
                        />
                      </div>
                    ) : (
                      <ExternalLink className="size-3.5 shrink-0 text-muted-foreground group-hover:text-primary" />
                    )}
                  </a>
                ))}
              </CardContent>
            </Card>
          </section>
        )}

        {transactions.length > 0 && (
          <section className="space-y-3" aria-label="Transactions">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold tracking-tight text-foreground">
                Transactions
              </h2>
              <Link
                href="/news"
                className="text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                See all
              </Link>
            </div>

            <Card className="overflow-hidden py-0">
              <CardContent className="divide-y divide-border p-0">
                {transactions.slice(0, 5).map((tx) => {
                  const logo = tx.teamAbbrev
                    ? getTeamLogoUrl(tx.teamAbbrev, isDark ? "dark" : "light")
                    : null;

                  return (
                    <div
                      key={tx.id}
                      className="flex items-start gap-3 px-4 py-3"
                    >
                      {tx.teamAbbrev && logo ? (
                        <Link
                          href={`/teams/${tx.teamAbbrev}`}
                          aria-label={tx.teamName || tx.teamAbbrev}
                          className="mt-0.5 shrink-0 rounded-full transition-transform hover:scale-105"
                        >
                          <TeamLogoBadge
                            abbrev={tx.teamAbbrev}
                            logoUrl={logo}
                            size="sm"
                          />
                        </Link>
                      ) : (
                        <Badge
                          variant="secondary"
                          className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full p-0 text-[10px] font-bold"
                        >
                          NHL
                        </Badge>
                      )}
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                          <span className="truncate">
                            {tx.teamName || tx.teamAbbrev || "NHL"} /{" "}
                            {CATEGORY_LABELS[tx.category]}
                          </span>
                          {tx.date && (
                            <span className="shrink-0 tabular-nums">
                              <LocalDateTime
                                iso={tx.date}
                                options={SHORT_DATE}
                                fallback=""
                              />
                            </span>
                          )}
                        </div>
                        <p className="line-clamp-2 text-xs leading-snug text-foreground">
                          {tx.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </section>
        )}
      </aside>
    );
  }

  return (
    <section className="mt-7 flex flex-col gap-3" aria-label="League wire">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold tracking-tight text-foreground">
            League Wire
          </h2>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Latest NHL transactions &amp; headlines.
          </p>
        </div>
        <Button asChild variant="ghost" size="sm" className="h-7 gap-1 text-xs">
          <Link href="/news">
            Full News & Wire
            <ArrowRight className="size-3.5" />
          </Link>
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        {/* Transactions Wire */}
        <Card className="lg:col-span-3">
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="flex items-center gap-1.5 text-base font-semibold">
              <ArrowLeftRight className="size-4 text-primary" />
              Transactions Wire
            </CardTitle>
            <Link
              href="/news"
              className="text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              See all
            </Link>
          </CardHeader>
          <CardContent className="divide-y divide-border p-0">
            {transactions.slice(0, 8).map((tx) => {
              const logo = tx.teamAbbrev
                ? getTeamLogoUrl(tx.teamAbbrev, isDark ? "dark" : "light")
                : null;
              const accentColor = tx.teamAbbrev
                ? getTeamBarColor(tx.teamAbbrev, isDark)
                : null;
              return (
                <div
                  key={tx.id}
                  className="flex items-start justify-between gap-3 px-4 py-3 sm:items-center"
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
                    <p className="line-clamp-2 text-sm leading-snug text-foreground">
                      {tx.description}
                    </p>
                  </div>
                  <div className="mt-0.5 flex shrink-0 items-center gap-2 sm:mt-0">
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
                      <span className="hidden text-xs tabular-nums text-muted-foreground sm:inline">
                        <LocalDateTime
                          iso={tx.date}
                          options={SHORT_DATE}
                          fallback=""
                        />
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* League Headlines */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="flex items-center gap-1.5 text-base font-semibold">
              <Newspaper className="size-4 text-primary" />
              League Headlines
            </CardTitle>
            <Link
              href="/news"
              className="text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              More news
            </Link>
          </CardHeader>
          <CardContent className="divide-y divide-border p-0">
            {news.slice(0, 7).map((item) => (
              <a
                key={item.id}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-start justify-between gap-2 px-4 py-3 transition-colors hover:bg-accent/40"
              >
                <div className="flex min-w-0 flex-col gap-1">
                  <div className="flex items-center gap-1.5">
                    <Badge
                      variant={
                        item.source === "NHL.com" ? "default" : "secondary"
                      }
                      className="h-5 px-2 text-[0.6875rem] font-semibold"
                    >
                      {item.source}
                    </Badge>
                    {item.published && (
                      <span className="text-xs tabular-nums text-muted-foreground">
                        <LocalDateTime
                          iso={item.published}
                          options={SHORT_DATE}
                          fallback=""
                        />
                      </span>
                    )}
                  </div>
                  <p className="line-clamp-2 text-sm font-semibold leading-snug text-foreground group-hover:text-primary">
                    {item.headline}
                  </p>
                </div>
                <ExternalLink className="mt-1 size-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" />
              </a>
            ))}
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
