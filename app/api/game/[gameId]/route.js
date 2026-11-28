import { NextResponse } from "next/server";

const NHL_BASE = "https://api-web.nhle.com/v1/gamecenter";
const GAME_ID_REGEX = /^\d{10}$/;

export async function GET(_request, context) {
  const { gameId } = await context.params;

  if (!GAME_ID_REGEX.test(gameId)) {
    return NextResponse.json(
      { error: "Invalid gameId. Expected a 10-digit NHL game ID." },
      { status: 400 }
    );
  }

  try {
    const [boxscoreRes, landingRes] = await Promise.all([
      fetch(`${NHL_BASE}/${gameId}/boxscore`, { cache: "no-store" }),
      fetch(`${NHL_BASE}/${gameId}/landing`, { cache: "no-store" }),
    ]);

    const boxscore = boxscoreRes.ok ? await boxscoreRes.json() : null;
    const landing = landingRes.ok ? await landingRes.json() : null;

    if (!boxscore && !landing) {
      return NextResponse.json(
        { error: "Failed to fetch game details upstream" },
        { status: boxscoreRes.status || landingRes.status || 502 }
      );
    }

    return NextResponse.json(
      { boxscore, landing },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("Error fetching game details:", err);
    return NextResponse.json(
      { error: "Upstream game detail request failed" },
      { status: 502 }
    );
  }
}