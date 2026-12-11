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

export function formatGaa(gaa: number | string | null | undefined): string {
  if (gaa == null || Number.isNaN(Number(gaa))) return "—";
  return Number(gaa).toFixed(2);
}

export function formatPlusMinus(
  val: number | string | null | undefined
): string {
  const n = Number(val ?? 0);
  if (Number.isNaN(n)) return "0";
  return n > 0 ? `+${n}` : String(n);
}

export function parseToiSeconds(toi: string | null | undefined): number {
  if (!toi || typeof toi !== "string") return 0;
  const [min, sec] = toi.split(":").map(Number);
  if (Number.isNaN(min) || Number.isNaN(sec)) return 0;
  return min * 60 + sec;
}

export function formatSecondsToToi(
  seconds: number | null | undefined
): string {
  if (seconds == null || Number.isNaN(seconds) || seconds < 0) return "—";
  const rounded = Math.round(seconds);
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function formatPct(
  decimal: number | null | undefined,
  decimals = 1
): string {
  if (decimal == null || Number.isNaN(decimal)) return "—";
  const value = decimal <= 1 ? decimal * 100 : decimal;
  return `${value.toFixed(decimals)}%`;
}

export function formatHeightInches(inches: number | null | undefined): string {
  if (!inches || Number.isNaN(inches)) return "—";
  const feet = Math.floor(inches / 12);
  const rem = inches % 12;
  return `${feet}'${rem}"`;
}

export function formatSeasonLabel(seasonId: number | string | undefined): string {
  if (!seasonId) return "";
  const str = String(seasonId);
  if (str.length !== 8) return str;
  return `${str.slice(0, 4)}–${str.slice(6, 8)}`;
}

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
