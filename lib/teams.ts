export interface NhlTeam {
  id: number;
  abbrev: string;
  placeName: string;
  commonName: string;
  fullName: string;
  conference: "Eastern" | "Western";
  division: "Atlantic" | "Metropolitan" | "Central" | "Pacific";
  primaryColor: string;
  secondaryColor: string;
}

export const NHL_TEAMS: NhlTeam[] = [
  // Atlantic Division
  { id: 6, abbrev: "BOS", placeName: "Boston", commonName: "Bruins", fullName: "Boston Bruins", conference: "Eastern", division: "Atlantic", primaryColor: "#FFB81C", secondaryColor: "#111111" },
  { id: 7, abbrev: "BUF", placeName: "Buffalo", commonName: "Sabres", fullName: "Buffalo Sabres", conference: "Eastern", division: "Atlantic", primaryColor: "#003087", secondaryColor: "#FFB81C" },
  { id: 17, abbrev: "DET", placeName: "Detroit", commonName: "Red Wings", fullName: "Detroit Red Wings", conference: "Eastern", division: "Atlantic", primaryColor: "#C8102E", secondaryColor: "#FFFFFF" },
  { id: 13, abbrev: "FLA", placeName: "Florida", commonName: "Panthers", fullName: "Florida Panthers", conference: "Eastern", division: "Atlantic", primaryColor: "#C8102E", secondaryColor: "#041E42" },
  { id: 8, abbrev: "MTL", placeName: "Montréal", commonName: "Canadiens", fullName: "Montréal Canadiens", conference: "Eastern", division: "Atlantic", primaryColor: "#AF1E2D", secondaryColor: "#192168" },
  { id: 9, abbrev: "OTT", placeName: "Ottawa", commonName: "Senators", fullName: "Ottawa Senators", conference: "Eastern", division: "Atlantic", primaryColor: "#C52032", secondaryColor: "#C2912C" },
  { id: 14, abbrev: "TBL", placeName: "Tampa Bay", commonName: "Lightning", fullName: "Tampa Bay Lightning", conference: "Eastern", division: "Atlantic", primaryColor: "#002868", secondaryColor: "#FFFFFF" },
  { id: 10, abbrev: "TOR", placeName: "Toronto", commonName: "Maple Leafs", fullName: "Toronto Maple Leafs", conference: "Eastern", division: "Atlantic", primaryColor: "#00205B", secondaryColor: "#FFFFFF" },

  // Metropolitan Division
  { id: 12, abbrev: "CAR", placeName: "Carolina", commonName: "Hurricanes", fullName: "Carolina Hurricanes", conference: "Eastern", division: "Metropolitan", primaryColor: "#CC0000", secondaryColor: "#111111" },
  { id: 29, abbrev: "CBJ", placeName: "Columbus", commonName: "Blue Jackets", fullName: "Columbus Blue Jackets", conference: "Eastern", division: "Metropolitan", primaryColor: "#002654", secondaryColor: "#CE1126" },
  { id: 1, abbrev: "NJD", placeName: "New Jersey", commonName: "Devils", fullName: "New Jersey Devils", conference: "Eastern", division: "Metropolitan", primaryColor: "#CE1126", secondaryColor: "#111111" },
  { id: 2, abbrev: "NYI", placeName: "New York", commonName: "Islanders", fullName: "New York Islanders", conference: "Eastern", division: "Metropolitan", primaryColor: "#00539B", secondaryColor: "#F47D30" },
  { id: 3, abbrev: "NYR", placeName: "New York", commonName: "Rangers", fullName: "New York Rangers", conference: "Eastern", division: "Metropolitan", primaryColor: "#0038A8", secondaryColor: "#CE1126" },
  { id: 4, abbrev: "PHI", placeName: "Philadelphia", commonName: "Flyers", fullName: "Philadelphia Flyers", conference: "Eastern", division: "Metropolitan", primaryColor: "#F74902", secondaryColor: "#111111" },
  { id: 5, abbrev: "PIT", placeName: "Pittsburgh", commonName: "Penguins", fullName: "Pittsburgh Penguins", conference: "Eastern", division: "Metropolitan", primaryColor: "#FCB514", secondaryColor: "#111111" },
  { id: 15, abbrev: "WSH", placeName: "Washington", commonName: "Capitals", fullName: "Washington Capitals", conference: "Eastern", division: "Metropolitan", primaryColor: "#C8102E", secondaryColor: "#041E42" },

  // Central Division
  { id: 16, abbrev: "CHI", placeName: "Chicago", commonName: "Blackhawks", fullName: "Chicago Blackhawks", conference: "Western", division: "Central", primaryColor: "#CF0A2C", secondaryColor: "#FF671F" },
  { id: 21, abbrev: "COL", placeName: "Colorado", commonName: "Avalanche", fullName: "Colorado Avalanche", conference: "Western", division: "Central", primaryColor: "#6F263D", secondaryColor: "#236192" },
  { id: 25, abbrev: "DAL", placeName: "Dallas", commonName: "Stars", fullName: "Dallas Stars", conference: "Western", division: "Central", primaryColor: "#006847", secondaryColor: "#8F8F8C" },
  { id: 30, abbrev: "MIN", placeName: "Minnesota", commonName: "Wild", fullName: "Minnesota Wild", conference: "Western", division: "Central", primaryColor: "#154734", secondaryColor: "#A6192E" },
  { id: 18, abbrev: "NSH", placeName: "Nashville", commonName: "Predators", fullName: "Nashville Predators", conference: "Western", division: "Central", primaryColor: "#FFB81C", secondaryColor: "#041E42" },
  { id: 19, abbrev: "STL", placeName: "St. Louis", commonName: "Blues", fullName: "St. Louis Blues", conference: "Western", division: "Central", primaryColor: "#002F87", secondaryColor: "#FCB514" },
  { id: 68, abbrev: "UTA", placeName: "Utah", commonName: "Mammoth", fullName: "Utah Mammoth", conference: "Western", division: "Central", primaryColor: "#6CACE4", secondaryColor: "#111111" },
  { id: 52, abbrev: "WPG", placeName: "Winnipeg", commonName: "Jets", fullName: "Winnipeg Jets", conference: "Western", division: "Central", primaryColor: "#041E42", secondaryColor: "#004C97" },

  // Pacific Division
  { id: 24, abbrev: "ANA", placeName: "Anaheim", commonName: "Ducks", fullName: "Anaheim Ducks", conference: "Western", division: "Pacific", primaryColor: "#F47A38", secondaryColor: "#B9975B" },
  { id: 20, abbrev: "CGY", placeName: "Calgary", commonName: "Flames", fullName: "Calgary Flames", conference: "Western", division: "Pacific", primaryColor: "#D2001C", secondaryColor: "#FAAF19" },
  { id: 22, abbrev: "EDM", placeName: "Edmonton", commonName: "Oilers", fullName: "Edmonton Oilers", conference: "Western", division: "Pacific", primaryColor: "#FF4C00", secondaryColor: "#041E42" },
  { id: 26, abbrev: "LAK", placeName: "Los Angeles", commonName: "Kings", fullName: "Los Angeles Kings", conference: "Western", division: "Pacific", primaryColor: "#111111", secondaryColor: "#A2AAAD" },
  { id: 28, abbrev: "SJS", placeName: "San Jose", commonName: "Sharks", fullName: "San Jose Sharks", conference: "Western", division: "Pacific", primaryColor: "#006D75", secondaryColor: "#EA7200" },
  { id: 55, abbrev: "SEA", placeName: "Seattle", commonName: "Kraken", fullName: "Seattle Kraken", conference: "Western", division: "Pacific", primaryColor: "#001628", secondaryColor: "#99D9D9" },
  { id: 23, abbrev: "VAN", placeName: "Vancouver", commonName: "Canucks", fullName: "Vancouver Canucks", conference: "Western", division: "Pacific", primaryColor: "#00205B", secondaryColor: "#00843D" },
  { id: 54, abbrev: "VGK", placeName: "Vegas", commonName: "Golden Knights", fullName: "Vegas Golden Knights", conference: "Western", division: "Pacific", primaryColor: "#B4975A", secondaryColor: "#333F42" },
];

const BY_ABBREV = new Map<string, NhlTeam>(
  NHL_TEAMS.map((t) => [t.abbrev.toUpperCase(), t])
);
const BY_ID = new Map<number, NhlTeam>(
  NHL_TEAMS.map((t) => [Number(t.id), t])
);

/** Returns a shallow copy of all 32 NHL teams so callers can sort safely without mutating `NHL_TEAMS`. */
export function getAllTeams(): NhlTeam[] {
  return [...NHL_TEAMS];
}

export function getTeamByAbbrev(abbrev?: string | null): NhlTeam | null {
  if (!abbrev) return null;
  return BY_ABBREV.get(String(abbrev).trim().toUpperCase()) ?? null;
}

export function getTeamById(id?: number | string | null): NhlTeam | null {
  if (id == null) return null;
  return BY_ID.get(Number(id)) ?? null;
}

export function getTeamPrimaryColor(
  abbrev?: string | null,
  fallback = "#334155"
): string {
  return getTeamByAbbrev(abbrev)?.primaryColor ?? fallback;
}

export function getTeamSecondaryColor(
  abbrev?: string | null,
  fallback = "#94a3b8"
): string {
  return getTeamByAbbrev(abbrev)?.secondaryColor ?? fallback;
}

/** Returns high-contrast foreground text (`#0f172a` or `#ffffff`) for a dynamic team background hex. */
export function getContrastTextColor(hex: string): "#0f172a" | "#ffffff" {
  return getHexLuminance(hex) > 0.52 ? "#0f172a" : "#ffffff";
}

/** Relative luminance in `[0, 1]` used to spot near-black team primaries against dark surfaces. */
function getHexLuminance(hex: string): number {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return 0.5;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Returns a contrast-safe team accent color for bars, charts, and rink markers.
 * In dark mode, promotes brighter secondary colors when primary luminance is too dark (e.g. LAK, SEA).
 */
export function getTeamBarColor(
  abbrev?: string | null,
  isDark = false,
  fallback = "#3b82f6"
): string {
  const team = getTeamByAbbrev(abbrev);
  if (!team) return fallback;
  if (isDark && getHexLuminance(team.primaryColor) < 0.12) {
    return getHexLuminance(team.secondaryColor) > 0.12
      ? team.secondaryColor
      : fallback;
  }
  return team.primaryColor;
}

/** Parses a 6-digit hex color into `[r, g, b]` in `0..255`. */
function parseHexRgb(hex: string): [number, number, number] | null {
  const clean = hex.replace("#", "").trim();
  if (clean.length !== 6) return null;
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
  return [r, g, b];
}

/** Euclidean distance in RGB space (`0..441.67`) to detect visually similar team colors. */
function getRgbDistance(hexA: string, hexB: string): number {
  const a = parseHexRgb(hexA);
  const b = parseHexRgb(hexB);
  if (!a || !b) return 255;
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

/**
 * Returns a pair of contrast-safe, visually distinct bar/chart colors for two teams or players.
 * When two teams share close primary hues (e.g. TOR vs TBL), promotes the second team's
 * contrast-safe secondary color or falls back to amber/cyan.
 */
export function getDistinctTeamBarColors(
  firstAbbrev: string | null | undefined,
  secondAbbrev: string | null | undefined,
  isDark = false,
  firstFallback = "#2563eb",
  secondFallback = "#dc2626"
): [string, string] {
  const c1 = getTeamBarColor(firstAbbrev, isDark, firstFallback);
  const c2 = getTeamBarColor(secondAbbrev, isDark, secondFallback);

  if (getRgbDistance(c1, c2) >= 95) {
    return [c1, c2];
  }

  const secondTeam = getTeamByAbbrev(secondAbbrev);
  if (secondTeam) {
    const sec = secondTeam.secondaryColor;
    const secSafe = !isDark || getHexLuminance(sec) > 0.12;
    if (secSafe && getRgbDistance(c1, sec) >= 95) {
      return [c1, sec];
    }
  }

  const distinctFallback =
    getRgbDistance(c1, "#f59e0b") >= 95 ? "#f59e0b" : "#06b6d4";
  return [c1, distinctFallback];
}

/** Returns the official NHLe SVG team logo URL for light or dark backgrounds. */
export function getTeamLogoUrl(
  abbrev?: string | null,
  variant: "light" | "dark" = "light"
): string {
  const code = String(abbrev ?? "").trim().toUpperCase();
  if (!code) return "";
  const suffix = variant === "dark" ? "dark" : "light";
  return `https://assets.nhle.com/logos/nhl/svg/${code}_${suffix}.svg`;
}

export function getTeamsByDivision(): Record<string, NhlTeam[]> {
  return NHL_TEAMS.reduce<Record<string, NhlTeam[]>>((acc, team) => {
    if (!acc[team.division]) acc[team.division] = [];
    acc[team.division].push(team);
    return acc;
  }, {});
}
