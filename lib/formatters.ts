/** Formats goalie save percentage in hockey notation (e.g. `.917`, `1.000`, or `—` on zero SA). */
export function formatSavePct(
  pct: number | string | null | undefined,
  shotsAgainst?: number | null
): string {
  if (shotsAgainst === 0 || pct == null || Number.isNaN(Number(pct))) {
    return "—";
  }
  const num = Number(pct);
  if (num >= 1) return "1.000";
  return `.${Math.round(num * 1000)
    .toString()
    .padStart(3, "0")}`;
}

/** Formats Goals Against Average to two decimal places (e.g. `2.45`). */
export function formatGaa(gaa: number | string | null | undefined): string {
  if (gaa == null || Number.isNaN(Number(gaa))) return "—";
  return Number(gaa).toFixed(2);
}

/** Formats plus/minus with an explicit `+` prefix for positive values. */
export function formatPlusMinus(
  val: number | string | null | undefined
): string {
  const n = Number(val ?? 0);
  if (Number.isNaN(n)) return "0";
  return n > 0 ? `+${n}` : String(n);
}

/** Parses `"MM:SS"` clock or time-on-ice strings into total seconds. */
export function parseToiSeconds(toi: string | null | undefined): number {
  if (!toi || typeof toi !== "string") return 0;
  const [min, sec] = toi.split(":").map(Number);
  if (Number.isNaN(min) || Number.isNaN(sec)) return 0;
  return min * 60 + sec;
}

/** Formats a duration in seconds into `"M:SS"` time-on-ice notation. */
export function formatSecondsToToi(
  seconds: number | null | undefined
): string {
  if (seconds == null || Number.isNaN(seconds) || seconds < 0) return "—";
  const rounded = Math.round(seconds);
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

/**
 * Formats a ratio (`0.145`) or already-scaled percentage (`14.5`) into `"14.5%"`.
 * Pass `mode = "ratio"` or `"percent"` when the caller knows the input scale; `"auto"` preserves
 * backward compatibility by scaling values `<= 1` by 100.
 */
export function formatPct(
  decimal: number | null | undefined,
  decimals = 1,
  mode: "auto" | "ratio" | "percent" = "auto"
): string {
  if (decimal == null || Number.isNaN(decimal)) return "—";
  const value =
    mode === "ratio"
      ? decimal * 100
      : mode === "percent"
        ? decimal
        : decimal <= 1
          ? decimal * 100
          : decimal;
  return `${value.toFixed(decimals)}%`;
}

/** Formats height in inches into feet-and-inches notation (e.g. `6'2"`). */
export function formatHeightInches(inches: number | null | undefined): string {
  if (!inches || Number.isNaN(inches)) return "—";
  const feet = Math.floor(inches / 12);
  const rem = inches % 12;
  return `${feet}'${rem}"`;
}

/** Formats an 8-digit NHL season ID (`20262027`) as `"2026–27"`. */
export function formatSeasonLabel(seasonId: number | string | undefined): string {
  if (!seasonId) return "";
  const str = String(seasonId);
  if (str.length !== 8) return str;
  return `${str.slice(0, 4)}–${str.slice(6, 8)}`;
}

/** Computes current age from a `"YYYY-MM-DD"` birthDate string using UTC calendar components. */
export function calculateAge(birthDate?: string | null): number | null {
  if (!birthDate) return null;
  const parts = birthDate.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  const [year, month, day] = parts;
  const today = new Date();
  let age = today.getUTCFullYear() - year;
  const monthDiff = today.getUTCMonth() + 1 - month;
  if (monthDiff < 0 || (monthDiff === 0 && today.getUTCDate() < day)) {
    age -= 1;
  }
  return age;
}
