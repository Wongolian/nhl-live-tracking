import { NextResponse } from "next/server";
import { COMPLETED_CACHE_CONTROL, fetchNhlGlossary } from "@/lib/nhl";

export async function GET() {
  const glossary = await fetchNhlGlossary();
  return NextResponse.json(glossary, {
    headers: { "Cache-Control": COMPLETED_CACHE_CONTROL },
  });
}
