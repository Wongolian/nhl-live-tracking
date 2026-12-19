"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import useSWR from "swr";
import { Card } from "@/components/ui/card";
import { ListSkeleton } from "@/components/ui/loading-skeletons";
import type { LeagueWireResponse } from "@/app/api/wire/route";
import { jsonFetcher } from "@/lib/fetcher";
import { WatchlistTonightStrip } from "@/components/watchlist/watchlist-tonight-strip";
import { Story, Move } from "./news-wire-client";

export function PreGameWirePanel({
  showWatchlist,
}: {
  showWatchlist: boolean;
}) {
  const { data, isLoading } = useSWR<LeagueWireResponse>(
    "/api/wire?txLimit=5&newsLimit=4",
    jsonFetcher,
    { refreshInterval: 900000, revalidateOnFocus: false },
  );
  const news = data?.news ?? [];
  const transactions = data?.transactions ?? [];
  return (
    <section aria-label="League wire" className="ot-wire">
      {news.length > 0 && (
        <div className="mb-4 flex items-center justify-between">
          <h2>Headlines</h2>
          <Link
            className="flex items-center gap-2 text-xs font-bold text-primary"
            href="/news"
          >
            All news <ArrowRight size={15} />
          </Link>
        </div>
      )}
      <div className="wire">
        {isLoading && !data && <ListSkeleton label="Loading news" rows={4} />}
        {news.length > 0 && (
          <div className="stories">
            {news.map((story) => (
              <Story key={story.id} story={story} brief />
            ))}
          </div>
        )}
        <div className="flex min-w-0 flex-col gap-4 empty:hidden">
          {transactions.length > 0 && (
            <Card>
              <h3 className="division-title px-4 pt-4">Transactions</h3>
              {transactions.map((item) => (
                <Move key={item.id} item={item} />
              ))}
            </Card>
          )}
          {showWatchlist && <WatchlistTonightStrip />}
        </div>
      </div>
    </section>
  );
}
