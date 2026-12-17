"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import useSWR from "swr";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { LeagueWireResponse } from "@/app/api/wire/route";
import { jsonFetcher } from "@/lib/fetcher";
import { Story, Move } from "./news-wire-client";

export function PreGameWirePanel() {
  const { data, isLoading } = useSWR<LeagueWireResponse>(
    "/api/wire?txLimit=5&newsLimit=4",
    jsonFetcher,
    { refreshInterval: 900000, revalidateOnFocus: false },
  );
  if (isLoading) return <Skeleton className="mt-8 h-56" />;
  if (!data?.news?.length && !data?.transactions?.length) return null;
  return (
    <section aria-label="League wire" className="mt-8">
      <div className="mb-4 flex items-center justify-between">
        <h2>League Wire</h2>
        <Link
          className="flex items-center gap-2 text-xs font-bold text-primary"
          href="/news"
        >
          All coverage <ArrowRight size={15} />
        </Link>
      </div>
      <div className="wire">
        {!!data.news.length && (
          <div className="stories">
            {data.news.map((story) => (
              <Story key={story.id} story={story} brief />
            ))}
          </div>
        )}
        {!!data.transactions.length && (
          <Card>
            <h3 className="division-title px-4 pt-4">Transactions</h3>
            {data.transactions.map((item) => (
              <Move key={item.id} item={item} />
            ))}
          </Card>
        )}
      </div>
    </section>
  );
}
