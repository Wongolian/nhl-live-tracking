/** Bound cold-cache fan-out while preserving the input order. */
export async function mapLimited<T, U>(
  items: readonly T[],
  limit: number,
  work: (value: T) => Promise<U>,
): Promise<U[]> {
  if (!Number.isInteger(limit) || limit < 1)
    throw new RangeError("Expected a positive concurrency limit");
  const results = new Array<U>(items.length);
  let next = 0;
  async function run() {
    while (next < items.length) {
      const index = next++;
      results[index] = await work(items[index]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return results;
}
