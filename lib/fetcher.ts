export class RequestError extends Error {
  constructor(
    readonly status: number,
    readonly retryAfter: number,
  ) {
    super(`Request failed (${status})`);
  }
}

export function retrySeconds(value: string | null) {
  if (!value) return 0;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, seconds);
  return Math.max(0, Math.ceil((Date.parse(value) - Date.now()) / 1000)) || 0;
}

export async function jsonFetcher<T = unknown>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok)
    throw new RequestError(
      res.status,
      retrySeconds(res.headers.get("Retry-After")),
    );
  return res.json() as Promise<T>;
}
