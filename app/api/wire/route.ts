import { NextResponse } from "next/server";
import {
  fetchEspnTransactions,
  type EspnTransactionItem,
  type LeagueNewsItem,
} from "@/lib/espn/nhl";
import { fetchCombinedLeagueNews } from "@/lib/nhl/news";

export interface LeagueWireResponse {
  transactions: EspnTransactionItem[];
  news: LeagueNewsItem[];
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawTxLimit = Number(searchParams.get("txLimit") ?? "20");
  const rawNewsLimit = Number(searchParams.get("newsLimit") ?? "12");
  const txLimit = Number.isFinite(rawTxLimit)
    ? Math.max(5, Math.min(80, rawTxLimit))
    : 20;
  const newsLimit = Number.isFinite(rawNewsLimit)
    ? Math.max(4, Math.min(30, rawNewsLimit))
    : 12;

  const [transactions, news] = await Promise.all([
    fetchEspnTransactions(txLimit),
    fetchCombinedLeagueNews(newsLimit),
  ]);

  const payload: LeagueWireResponse = { transactions, news };
  return NextResponse.json(payload, {
    headers: {
      "Cache-Control": "public, s-maxage=28800, stale-while-revalidate=3600",
    },
  });
}
