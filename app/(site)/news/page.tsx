import { Suspense } from "react";
import type { Metadata } from "next";
import { NewsWireClient } from "@/components/news/news-wire-client";
import { Skeleton } from "@/components/ui/skeleton";
import { ListSkeleton } from "@/components/ui/loading-skeletons";
import { fetchEspnTransactions } from "@/lib/espn/nhl";
import { fetchCombinedLeagueNews } from "@/lib/nhl/news";

export const metadata: Metadata = {
  title: "NHL News & Transactions Wire",
  description:
    "Live NHL transactions wire (trades, recalls, waivers, IR moves) and league-wide news from NHL.com and ESPN.",
};

function NewsFallback() {
  return (
    <div className="mx-auto w-full max-w-360 space-y-6 px-3 sm:px-5 lg:px-6">
      <div className="space-y-2">
        <Skeleton className="h-8 w-72" />
        <Skeleton className="h-4 w-96" />
      </div>
      <Skeleton className="h-9 w-72" />
      <ListSkeleton label="Loading news" rows={7} />
    </div>
  );
}

async function NewsWireServer() {
  const [transactions, news] = await Promise.all([
    fetchEspnTransactions(60),
    fetchCombinedLeagueNews(24),
  ]);

  return <NewsWireClient transactions={transactions} news={news} />;
}

export default function NewsPage() {
  return (
    <main className="pt-5">
      <Suspense fallback={<NewsFallback />}>
        <NewsWireServer />
      </Suspense>
    </main>
  );
}
