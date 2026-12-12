import { cacheLife } from "next/cache";
import { fetchWithTimeout, NHL_STATS_REST_BASE } from "./client";
import {
  BUILTIN_GLOSSARY,
  normalizeGlossaryPayload,
  type GlossaryEntry,
} from "./glossary-data";

export { BUILTIN_GLOSSARY, normalizeGlossaryPayload, type GlossaryEntry };

/**
 * Fetches the official NHL Stats REST glossary (`/stats/rest/en/glossary`)
 * and merges it with built-in definitions.
 */
export async function fetchNhlGlossary(): Promise<Record<string, GlossaryEntry>> {
  "use cache";

  try {
    const res = await fetchWithTimeout(`${NHL_STATS_REST_BASE}/glossary`);
    cacheLife("completed");
    if (!res.ok) return { ...BUILTIN_GLOSSARY };
    const raw: unknown = await res.json();
    return normalizeGlossaryPayload(raw);
  } catch {
    cacheLife("completed");
    return { ...BUILTIN_GLOSSARY };
  }
}
