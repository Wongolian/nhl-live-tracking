export interface GlossaryEntry {
  label: string;
  definition: string;
}

export const BUILTIN_GLOSSARY: Record<string, GlossaryEntry> = {
  GP: {
    label: "Games Played",
    definition: "Total games played by a player or team.",
  },
  PTS: {
    label: "Points",
    definition:
      "Team standings points (2 for a win, 1 for an OT/SO loss) or skater scoring points (G + A).",
  },
  PACE: {
    label: "84-Game Points Pace",
    definition:
      "Projected full-season points extrapolated over an 84-game NHL regular season.",
  },
  "P%": {
    label: "Points Percentage",
    definition: "Percentage of possible standings points earned.",
  },
  RW: {
    label: "Regulation Wins",
    definition: "Games won in regulation time (first tiebreaker in NHL standings).",
  },
  ROW: {
    label: "Regulation + Overtime Wins",
    definition: "Games won in regulation or 5-minute overtime (excludes shootouts).",
  },
  DIFF: {
    label: "Goal Differential",
    definition: "Goals For minus Goals Against.",
  },
  L10: {
    label: "Last 10 Games",
    definition: "Team record over its 10 most recent games.",
  },
  SOG: {
    label: "Shots on Goal",
    definition: "Shots directed at the net that either score or are saved by the goalie.",
  },
  "S%": {
    label: "Shooting Percentage",
    definition: "Percentage of shots on goal that result in a goal.",
  },
  "FO%": {
    label: "Faceoff Win Percentage",
    definition: "Percentage of faceoffs won.",
  },
  "PP%": {
    label: "Power Play Percentage",
    definition: "Percentage of power-play opportunities converted into goals.",
  },
  "PK%": {
    label: "Penalty Kill Percentage",
    definition: "Percentage of shorthanded situations successfully killed without allowing a goal.",
  },
  "TOI/GP": {
    label: "Time on Ice per Game",
    definition: "Average ice time logged per game played.",
  },
  PIM: {
    label: "Penalty Minutes",
    definition: "Total penalty minutes assessed.",
  },
  PPG: {
    label: "Power-Play Goals",
    definition: "Goals scored while the team holds a skater advantage.",
  },
  SHG: {
    label: "Shorthanded Goals",
    definition: "Goals scored while the team is shorthanded.",
  },
  GWG: {
    label: "Game-Winning Goals",
    definition: "Goal that puts the winning team ahead for good.",
  },
  "SAT%": {
    label: "Shot Attempts Percentage (Corsi%)",
    definition:
      "Share of 5v5 shot attempts (SOG + missed + blocked) for while on ice.",
  },
  "SAT Rel": {
    label: "Relative Shot Attempts %",
    definition: "Player's on-ice 5v5 SAT% minus team's off-ice 5v5 SAT%.",
  },
  "USAT%": {
    label: "Unblocked Shot Attempts % (Fenwick%)",
    definition: "Share of 5v5 unblocked shot attempts (SOG + missed) while on ice.",
  },
  "USAT Rel": {
    label: "Relative Unblocked Shot Attempts %",
    definition: "Player's on-ice 5v5 USAT% minus team's off-ice 5v5 USAT%.",
  },
  PDO: {
    label: "PDO (SPSV%)",
    definition:
      "Sum of on-ice 5v5 shooting percentage and on-ice 5v5 save percentage (baseline 100.0).",
  },
  "OZ%": {
    label: "Offensive Zone Time / Start %",
    definition: "Share of time or faceoff starts occurring in the offensive zone.",
  },
  "NZ%": {
    label: "Neutral Zone Time / Start %",
    definition: "Share of time or faceoff starts occurring in the neutral zone.",
  },
  "DZ%": {
    label: "Defensive Zone Time / Start %",
    definition: "Share of time or faceoff starts occurring in the defensive zone.",
  },
  "G/60": {
    label: "Goals per 60 Minutes",
    definition: "5v5 scoring rate normalized to 60 minutes of ice time.",
  },
  "A/60": {
    label: "Assists per 60 Minutes",
    definition: "5v5 assist rate normalized to 60 minutes of ice time.",
  },
  "P/60": {
    label: "Points per 60 Minutes",
    definition: "5v5 points rate normalized to 60 minutes of ice time.",
  },
  "S/60": {
    label: "Shots per 60 Minutes",
    definition: "Individual shots on goal per 60 minutes of ice time.",
  },
  "H/60": {
    label: "Hits per 60 Minutes",
    definition: "Hits credited per 60 minutes of ice time.",
  },
  "B/60": {
    label: "Blocked Shots per 60 Minutes",
    definition: "Shots blocked per 60 minutes of ice time.",
  },
  QS: {
    label: "Quality Starts",
    definition:
      "Starts where a goalie posts at least league-average SV% (or .885+ with <= 2 GA).",
  },
  "QS%": {
    label: "Quality Start Percentage",
    definition: "Percentage of starts classified as Quality Starts.",
  },
  GAA: {
    label: "Goals Against Average",
    definition: "Average goals allowed per 60 minutes played.",
  },
  "SV%": {
    label: "Save Percentage",
    definition: "Percentage of shots on goal stopped by the goaltender.",
  },
  SO: {
    label: "Shutouts",
    definition: "Complete games played without allowing a goal.",
  },
  xGF: {
    label: "Expected Goals For",
    definition:
      "Shot quality estimate summing goal probability based on shot location, type, and situation.",
  },
  HD: {
    label: "High Danger",
    definition: "Shots or saves originating from the high-danger inner slot area.",
  },
  "GF/GP": {
    label: "Goals For per Game",
    definition: "Average goals scored per game played.",
  },
  "GA/GP": {
    label: "Goals Against per Game",
    definition: "Average goals allowed per game played.",
  },
  "SF/GP": {
    label: "Shots For per Game",
    definition: "Average shots on goal generated per game played.",
  },
  "SA/GP": {
    label: "Shots Against per Game",
    definition: "Average shots on goal allowed per game played.",
  },
  "Net Pen/60": {
    label: "Net Penalties per 60",
    definition:
      "Penalties drawn minus penalties taken per 60 minutes (positive means drawing more penalties).",
  },
};

interface RawGlossaryRow {
  abbreviation?: string;
  fullName?: string;
  definition?: string;
  firstDefined?: string;
}

/**
 * Normalizes the NHL Stats REST glossary response and merges it with
 * `BUILTIN_GLOSSARY` so app-specific abbreviations always have clear definitions.
 */
export function normalizeGlossaryPayload(
  raw: unknown
): Record<string, GlossaryEntry> {
  const merged: Record<string, GlossaryEntry> = { ...BUILTIN_GLOSSARY };
  if (!raw || typeof raw !== "object") return merged;

  const rows = (raw as { data?: unknown }).data;
  if (!Array.isArray(rows)) return merged;

  for (const item of rows) {
    if (!item || typeof item !== "object") continue;
    const row = item as RawGlossaryRow;
    const abbr = typeof row.abbreviation === "string" ? row.abbreviation.trim() : "";
    const def = typeof row.definition === "string" ? row.definition.trim() : "";
    const label = typeof row.fullName === "string" ? row.fullName.trim() : abbr;
    if (!abbr || !def) continue;

    // Keep built-in concise definitions if present, otherwise store official entry
    if (!merged[abbr]) {
      merged[abbr] = { label: label || abbr, definition: def };
    }
  }

  return merged;
}
