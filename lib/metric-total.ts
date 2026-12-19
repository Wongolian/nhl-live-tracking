/** A career sum requires every season. Zero is a valid measurement. */
export function sumNullable<T>(
  rows: readonly T[],
  pick: (row: T) => number | null,
): number | null {
  if (!rows.length) return null;
  let total = 0;
  for (const row of rows) {
    const value = pick(row);
    if (value == null || !Number.isFinite(value)) return null;
    total += value;
  }
  return total;
}
