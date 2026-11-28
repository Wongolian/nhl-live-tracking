import { NextResponse } from "next/server";

const NHL_SCORE_BASE = "https://api-web.nhle.com/v1/score";
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const date = searchParams.get("date");

  if (date && !DATE_REGEX.test(date)) {
    return NextResponse.json(
      { error: "Invalid date format. Expected YYYY-MM-DD." },
      { status: 400 }
    );
  }

  const targetUrl = date
    ? `${NHL_SCORE_BASE}/${date}`
    : `${NHL_SCORE_BASE}/now`;

  try {
    const res = await fetch(targetUrl, { cache: "no-store" });
    if (!res.ok) {
      return NextResponse.json(
        { error: "Failed to fetch NHL scores upstream" },
        { status: res.status }
      );
    }

    const data = await res.json();
    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("Error proxying NHL scores:", err);
    return NextResponse.json(
      { error: "Upstream NHL score request failed" },
      { status: 502 }
    );
  }
}