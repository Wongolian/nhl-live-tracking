import {
  NHL_TEAMS,
  getTeamPrimaryColor,
  getTeamSecondaryColor,
} from "./teams";

export const TEAM_COLORS = Object.fromEntries(
  NHL_TEAMS.map((t) => [t.abbrev, t.primaryColor])
);

export const TEAM_SECONDARY_COLORS = Object.fromEntries(
  NHL_TEAMS.map((t) => [t.abbrev, t.secondaryColor])
);

export { getTeamPrimaryColor, getTeamSecondaryColor };