import { fetchWithTimeout } from "@/lib/nhl/client";
import { NextRequest, NextResponse } from "next/server";

const ALLOWED_HOST = "wsr.nhle.com";

/**
 * Server proxy for official NHLe optical-tracking sprite JSONs (`wsr.nhle.com/sprites/...`).
 * Enforces an HTTPS + host/path allowlist to prevent SSRF via the `url` query parameter.
 */
export async function GET(request: NextRequest) {
  const targetUrl = request.nextUrl.searchParams.get("url");

  if (!targetUrl) {
    return NextResponse.json({ error: "Missing url query param" }, { status: 400 });
  }

  let parsed: URL;
  try {
    parsed = new URL(targetUrl);
  } catch {
    return NextResponse.json({ error: "Invalid URL" }, { status: 400 });
  }

  // Restrict to NHL sprite paths over HTTPS
  if (
    parsed.protocol !== "https:" ||
    parsed.hostname !== ALLOWED_HOST ||
    !parsed.pathname.startsWith("/sprites/")
  ) {
    return NextResponse.json({ error: "URL not allowed" }, { status: 403 });
  }

  try {
    const upstream = await fetchWithTimeout(parsed.toString(), {
      method: "GET",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:161.0) Gecko/20100101 Firefox/161.0",
        Accept: "*/*",
        "Accept-Language": "en-CA,en-US;q=0.9,en;q=0.8",
        Referer: "https://www.nhl.com/",
        Origin: "https://www.nhl.com",
      },
      next: { revalidate: 30 },
    });

    if (!upstream.ok) {
      return NextResponse.json(
        { error: `Upstream HTTP ${upstream.status}` },
        { status: upstream.status }
      );
    }

    const data: unknown = await upstream.json();
    return NextResponse.json(data, { status: 200 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to fetch sprite JSON";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}