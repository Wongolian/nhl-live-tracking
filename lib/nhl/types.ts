export interface NhlLocalizedString {
  default?: string;
  fr?: string;
}

export interface NhlBroadcast {
  id?: number;
  market?: string;
  countryCode?: string;
  network?: string;
  sequenceNumber?: number;
}

export interface NhlPeriodDescriptor {
  number?: number;
  periodType?: string;
  maxRegulationPeriods?: number;
}

export interface NhlGameOutcome {
  lastPeriodType?: string;
}

export interface NhlClock {
  timeRemaining?: string;
  secondsRemaining?: number;
  running?: boolean;
  inIntermission?: boolean;
}

export interface NhlSituationTeam {
  abbrev?: string;
  strength?: number;
  situationDescriptions?: string[];
}

export interface NhlSituation {
  homeTeam?: NhlSituationTeam;
  awayTeam?: NhlSituationTeam;
  situationCode?: string;
  timeRemaining?: string;
}

export interface NhlTeamSummary {
  id?: number;
  abbrev: string;
  name?: NhlLocalizedString;
  commonName?: NhlLocalizedString;
  placeName?: NhlLocalizedString;
  placeNameWithPreposition?: NhlLocalizedString;
  logo?: string;
  darkLogo?: string;
  score?: number;
  sog?: number;
  record?: string;
}

export interface NhlGoalAssist {
  playerId?: number;
  name?: NhlLocalizedString;
  playerName?: NhlLocalizedString;
  assistsToDate?: number;
  sweaterNumber?: number;
}

export interface NhlGoal {
  eventId?: number;
  period?: number;
  periodDescriptor?: NhlPeriodDescriptor;
  timeInPeriod?: string;
  playerId?: number;
  name?: NhlLocalizedString;
  firstName?: NhlLocalizedString;
  lastName?: NhlLocalizedString;
  scorer?: NhlLocalizedString;
  headshot?: string;
  playerHeadshot?: string;
  teamAbbrev?: NhlLocalizedString | string;
  leadingTeamAbbrev?: NhlLocalizedString | string;
  goalsToDate?: number;
  awayScore?: number;
  homeScore?: number;
  strength?: string;
  shotType?: string;
  goalModifier?: string;
  assists?: NhlGoalAssist[];
  highlightClip?: number | string | null;
  brightcoveId?: number | string | null;
  highlightClipBrightcoveId?: number | string | null;
  videoId?: number | string | null;
  highlightClipSharingUrl?: string | null;
  pptReplayUrl?: string | null;
}

export interface NhlScoreboardGame {
  id: number;
  season?: number;
  gameType?: number;
  gameDate?: string;
  startTimeUTC?: string;
  venue?: NhlLocalizedString;
  venueTimezone?: string;
  gameState?: string;
  gameScheduleState?: string;
  period?: number;
  periodDescriptor?: NhlPeriodDescriptor;
  gameOutcome?: NhlGameOutcome;
  clock?: NhlClock;
  situation?: NhlSituation;
  tvBroadcasts?: NhlBroadcast[];
  awayTeam: NhlTeamSummary;
  homeTeam: NhlTeamSummary;
  goals?: NhlGoal[];
}

export interface NhlGameWeekDay {
  date: string;
  dayAbbrev: string;
  numberOfGames: number;
}

export interface NhlScoreboardResponse {
  prevDate?: string;
  currentDate?: string;
  nextDate?: string;
  gameWeek?: NhlGameWeekDay[];
  games: NhlScoreboardGame[];
}

export interface NhlBoxscoreSkater {
  playerId: number;
  sweaterNumber?: number;
  name?: NhlLocalizedString;
  position?: string;
  goals?: number;
  assists?: number;
  points?: number;
  plusMinus?: number;
  pim?: number;
  hits?: number;
  powerPlayGoals?: number;
  sog?: number;
  faceoffWinningPctg?: number;
  blockedShots?: number;
  shifts?: number;
  giveaways?: number;
  takeaways?: number;
  toi?: string;
}

export interface NhlBoxscoreGoalie {
  playerId: number;
  sweaterNumber?: number;
  name?: NhlLocalizedString;
  decision?: string;
  shotsAgainst?: number;
  saves?: number;
  goalsAgainst?: number;
  evenStrengthGoalsAgainst?: number;
  powerPlayGoalsAgainst?: number;
  shorthandedGoalsAgainst?: number;
  savePctg?: number | string;
  toi?: string;
  pim?: number;
}

export interface NhlTeamBoxscoreStats {
  forwards?: NhlBoxscoreSkater[];
  defense?: NhlBoxscoreSkater[];
  goalies?: NhlBoxscoreGoalie[];
}

export interface NhlBoxscoreResponse {
  id: number;
  gameDate?: string;
  startTimeUTC?: string;
  venue?: NhlLocalizedString;
  venueLocation?: NhlLocalizedString;
  venueTimezone?: string;
  gameState?: string;
  period?: number;
  periodDescriptor?: NhlPeriodDescriptor;
  gameOutcome?: NhlGameOutcome;
  clock?: NhlClock;
  situation?: NhlSituation;
  tvBroadcasts?: NhlBroadcast[];
  threeMinRecap?: number | string;
  condensedGame?: number | string;
  awayTeam?: NhlTeamSummary;
  homeTeam?: NhlTeamSummary;
  playerByGameStats?: {
    awayTeam?: NhlTeamBoxscoreStats;
    homeTeam?: NhlTeamBoxscoreStats;
  };
}

export interface NhlScoringPeriodBlock {
  periodDescriptor?: NhlPeriodDescriptor;
  goals?: NhlGoal[];
}

export interface NhlThreeStar {
  star: number;
  playerId: number;
  teamAbbrev: string;
  headshot?: string;
  name?: NhlLocalizedString | string;
  sweaterNo?: number;
  position?: string;
  goals?: number;
  assists?: number;
  points?: number;
  goalsAgainstAverage?: number;
  savePctg?: number;
}

export interface NhlLinescorePeriod {
  periodDescriptor?: NhlPeriodDescriptor;
  away?: number;
  home?: number;
}

export interface NhlMatchupSkaterLeaderSide {
  playerId?: number;
  name?: NhlLocalizedString;
  firstName?: NhlLocalizedString;
  lastName?: NhlLocalizedString;
  sweaterNumber?: number;
  positionCode?: string;
  headshot?: string;
  value?: number;
}

export interface NhlMatchupSkaterCategory {
  category: string;
  awayLeader?: NhlMatchupSkaterLeaderSide;
  homeLeader?: NhlMatchupSkaterLeaderSide;
}

export interface NhlMatchupGoalieLeader {
  playerId: number;
  name?: NhlLocalizedString;
  sweaterNumber?: number;
  headshot?: string;
  record?: string;
  gaa?: number;
  savePctg?: number;
  shutouts?: number;
}

export interface NhlMatchupGoalieTeamTotals {
  record?: string;
  gaa?: number;
  savePctg?: number;
  shutouts?: number;
  gamesPlayed?: number;
}

export interface NhlMatchupGoalieTeam {
  teamTotals?: NhlMatchupGoalieTeamTotals;
  leaders?: NhlMatchupGoalieLeader[];
}

export interface NhlSeasonSkaterStat {
  playerId: number;
  teamId?: number;
  sweaterNumber?: number;
  name?: NhlLocalizedString;
  position?: string;
  gamesPlayed?: number;
  goals?: number;
  assists?: number;
  points?: number;
  plusMinus?: number;
  pim?: number;
  powerPlayGoals?: number;
  gameWinningGoals?: number;
  shots?: number;
  blockedShots?: number;
  hits?: number;
  avgTimeOnIce?: string;
}

export interface NhlPenaltyPlayerRef {
  firstName?: NhlLocalizedString;
  lastName?: NhlLocalizedString;
  sweaterNumber?: number;
}

export interface NhlPenaltyItem {
  timeInPeriod?: string;
  type?: string;
  duration?: number;
  committedByPlayer?: NhlPenaltyPlayerRef;
  teamAbbrev?: NhlLocalizedString | string;
  drawnBy?: NhlPenaltyPlayerRef;
  descKey?: string;
  servedBy?: NhlLocalizedString;
}

export interface NhlPenaltyPeriodBlock {
  periodDescriptor?: NhlPeriodDescriptor;
  penalties?: NhlPenaltyItem[];
}

export interface NhlRightRailTeamStat {
  category: string;
  awayValue: number | string;
  homeValue: number | string;
}

export interface NhlRightRailScratch {
  id: number;
  firstName?: NhlLocalizedString;
  lastName?: NhlLocalizedString;
}

export interface NhlRightRailOfficial {
  fullName?: NhlLocalizedString;
  default?: string;
  sweaterNumber?: number;
}

export interface NhlRightRailResponse {
  seasonSeries?: NhlSeasonSeriesGame[];
  seasonSeriesWins?: {
    awayTeamWins?: number;
    homeTeamWins?: number;
  };
  linescore?: {
    byPeriod?: NhlLinescorePeriod[];
    totals?: { away?: number; home?: number };
  };
  shotsByPeriod?: NhlLinescorePeriod[];
  teamGameStats?: NhlRightRailTeamStat[];
  gameVideo?: {
    threeMinRecap?: number | string;
    threeMinRecapFr?: number | string;
    condensedGame?: number | string;
    condensedGameFr?: number | string;
  };
  gameInfo?: {
    referees?: NhlRightRailOfficial[];
    linesmen?: NhlRightRailOfficial[];
    awayTeam?: {
      headCoach?: NhlLocalizedString;
      scratches?: NhlRightRailScratch[];
    };
    homeTeam?: {
      headCoach?: NhlLocalizedString;
      scratches?: NhlRightRailScratch[];
    };
  };
}

export interface NhlSeasonSeriesGame {
  id?: number;
  gameDate?: string;
  gameState?: string;
  gameOutcome?: NhlGameOutcome;
  periodDescriptor?: NhlPeriodDescriptor;
  awayTeam?: { abbrev?: string; logo?: string; score?: number };
  homeTeam?: { abbrev?: string; logo?: string; score?: number };
}

export interface NhlLandingResponse {
  id: number;
  gameDate?: string;
  startTimeUTC?: string;
  venue?: NhlLocalizedString;
  venueLocation?: NhlLocalizedString;
  venueTimezone?: string;
  gameState?: string;
  period?: number;
  periodDescriptor?: NhlPeriodDescriptor;
  gameOutcome?: NhlGameOutcome;
  clock?: NhlClock;
  situation?: NhlSituation;
  tvBroadcasts?: NhlBroadcast[];
  threeMinRecap?: number | string;
  condensedGame?: number | string;
  awayTeam?: NhlTeamSummary;
  homeTeam?: NhlTeamSummary;
  seasonSeries?: NhlSeasonSeriesGame[];
  matchup?: {
    skaterComparison?: {
      contextLabel?: string;
      leaders?: NhlMatchupSkaterCategory[];
    };
    goalieComparison?: {
      awayTeam?: NhlMatchupGoalieTeam;
      homeTeam?: NhlMatchupGoalieTeam;
    };
  };
  skaterSeasonStats?: {
    skaters?: NhlSeasonSkaterStat[];
  };
  summary?: {
    scoring?: NhlScoringPeriodBlock[];
    penalties?: NhlPenaltyPeriodBlock[];
    threeStars?: NhlThreeStar[];
    linescore?: {
      byPeriod?: NhlLinescorePeriod[];
      totals?: { away?: number; home?: number };
    };
    teamStats?: {
      away?: { goalsForPerGame?: number };
      home?: { goalsForPerGame?: number };
    };
  };
  playerByGameStats?: {
    awayTeam?: NhlTeamBoxscoreStats;
    homeTeam?: NhlTeamBoxscoreStats;
  };
}

export interface NhlGameDetailsPayload {
  boxscore: NhlBoxscoreResponse | null;
  landing: NhlLandingResponse | null;
  rightRail: NhlRightRailResponse | null;
}

/* -------------------------------------------------------------------------- */
/* Play-by-Play & Shot Map                                                    */
/* -------------------------------------------------------------------------- */

export interface NhlRosterSpot {
  teamId: number;
  playerId: number;
  firstName?: NhlLocalizedString;
  lastName?: NhlLocalizedString;
  sweaterNumber?: number;
  positionCode?: string;
  headshot?: string;
}

export interface NhlPlayDetails {
  xCoord?: number;
  yCoord?: number;
  zoneCode?: string;
  shotType?: string;
  reason?: string;
  descKey?: string;
  typeCode?: string;
  duration?: number;
  eventOwnerTeamId?: number;
  scoringPlayerId?: number;
  scoringPlayerTotal?: number;
  assist1PlayerId?: number;
  assist2PlayerId?: number;
  shootingPlayerId?: number;
  goalieInNetId?: number;
  blockingPlayerId?: number;
  committedByPlayerId?: number;
  drawnByPlayerId?: number;
  hittingPlayerId?: number;
  hitteePlayerId?: number;
  winningPlayerId?: number;
  losingPlayerId?: number;
  playerId?: number;
  awayScore?: number;
  homeScore?: number;
  awaySOG?: number;
  homeSOG?: number;
  highlightClip?: number | string | null;
  highlightClipSharingUrl?: string | null;
}

export interface NhlPlayEvent {
  eventId: number;
  periodDescriptor?: NhlPeriodDescriptor;
  timeInPeriod?: string;
  timeRemaining?: string;
  situationCode?: string;
  homeTeamDefendingSide?: "left" | "right";
  typeCode?: number;
  typeDescKey: string;
  sortOrder?: number;
  details?: NhlPlayDetails;
}

export interface NhlPlayByPlayResponse {
  id: number;
  gameType?: number;
  gameState?: string;
  awayTeam: NhlTeamSummary;
  homeTeam: NhlTeamSummary;
  rosterSpots?: NhlRosterSpot[];
  plays: NhlPlayEvent[];
}

/* -------------------------------------------------------------------------- */
/* Standings                                                                  */
/* -------------------------------------------------------------------------- */

export interface NhlStandingsTeam {
  conferenceAbbrev?: string;
  conferenceName: "Eastern" | "Western" | string;
  conferenceSequence: number;
  divisionAbbrev?: string;
  divisionName: "Atlantic" | "Metropolitan" | "Central" | "Pacific" | string;
  divisionSequence: number;
  leagueSequence: number;
  wildcardSequence: number;
  clinchIndicator?: string;
  date?: string;
  gamesPlayed: number;
  wins: number;
  losses: number;
  otLosses: number;
  points: number;
  pointPctg: number;
  regulationWins: number;
  regulationPlusOtWins: number;
  goalFor: number;
  goalAgainst: number;
  goalDifferential: number;
  homeWins: number;
  homeLosses: number;
  homeOtLosses: number;
  roadWins: number;
  roadLosses: number;
  roadOtLosses: number;
  l10Wins: number;
  l10Losses: number;
  l10OtLosses: number;
  streakCode?: string;
  streakCount?: number;
  teamAbbrev: NhlLocalizedString;
  teamName: NhlLocalizedString;
  teamCommonName?: NhlLocalizedString;
  placeName?: NhlLocalizedString;
  teamLogo?: string;
  teamLogoDark?: string;
}

export interface NhlStandingsResponse {
  wildCardIndicator?: boolean;
  standingsDateTimeUtc?: string;
  standings: NhlStandingsTeam[];
}

/* -------------------------------------------------------------------------- */
/* League Leaders                                                             */
/* -------------------------------------------------------------------------- */

export interface NhlLeaderEntry {
  id: number;
  firstName?: NhlLocalizedString;
  lastName?: NhlLocalizedString;
  sweaterNumber?: number;
  headshot?: string;
  teamAbbrev: string;
  teamName?: NhlLocalizedString;
  teamLogo?: string;
  position?: string;
  value: number;
}

export interface NhlSkaterLeadersResponse {
  points?: NhlLeaderEntry[];
  goals?: NhlLeaderEntry[];
  assists?: NhlLeaderEntry[];
  plusMinus?: NhlLeaderEntry[];
  goalsPp?: NhlLeaderEntry[];
  goalsSh?: NhlLeaderEntry[];
  faceoffLeaders?: NhlLeaderEntry[];
  penaltyMins?: NhlLeaderEntry[];
  toi?: NhlLeaderEntry[];
}

export interface NhlGoalieLeadersResponse {
  wins?: NhlLeaderEntry[];
  savePctg?: NhlLeaderEntry[];
  goalsAgainstAverage?: NhlLeaderEntry[];
  shutouts?: NhlLeaderEntry[];
}

/* -------------------------------------------------------------------------- */
/* Club Stats, Roster & Schedule                                              */
/* -------------------------------------------------------------------------- */

export interface NhlClubSkaterStat {
  playerId: number;
  headshot?: string;
  firstName?: NhlLocalizedString;
  lastName?: NhlLocalizedString;
  positionCode?: string;
  gamesPlayed?: number;
  goals?: number;
  assists?: number;
  points?: number;
  plusMinus?: number;
  penaltyMinutes?: number;
  powerPlayGoals?: number;
  shorthandedGoals?: number;
  gameWinningGoals?: number;
  overtimeGoals?: number;
  shots?: number;
  shootingPctg?: number;
  avgTimeOnIcePerGame?: number;
  faceoffWinPctg?: number;
}

export interface NhlClubGoalieStat {
  playerId: number;
  headshot?: string;
  firstName?: NhlLocalizedString;
  lastName?: NhlLocalizedString;
  gamesPlayed?: number;
  gamesStarted?: number;
  wins?: number;
  losses?: number;
  overtimeLosses?: number;
  goalsAgainstAverage?: number;
  savePercentage?: number;
  shotsAgainst?: number;
  saves?: number;
  goalsAgainst?: number;
  shutouts?: number;
  timeOnIce?: number;
}

export interface NhlClubStatsResponse {
  season?: string;
  gameType?: number;
  skaters: NhlClubSkaterStat[];
  goalies: NhlClubGoalieStat[];
}

export interface NhlRosterPlayer {
  id: number;
  headshot?: string;
  firstName?: NhlLocalizedString;
  lastName?: NhlLocalizedString;
  sweaterNumber?: number;
  positionCode?: string;
  shootsCatches?: string;
  heightInInches?: number;
  heightInCentimeters?: number;
  weightInPounds?: number;
  weightInKilograms?: number;
  birthDate?: string;
  birthCity?: NhlLocalizedString;
  birthStateProvince?: NhlLocalizedString;
  birthCountry?: string;
}

export interface NhlClubRosterResponse {
  forwards: NhlRosterPlayer[];
  defensemen: NhlRosterPlayer[];
  goalies: NhlRosterPlayer[];
}

export interface NhlScheduleGame {
  id: number;
  season?: number;
  gameType?: number;
  gameDate: string;
  startTimeUTC?: string;
  venue?: NhlLocalizedString;
  gameState?: string;
  gameOutcome?: NhlGameOutcome;
  periodDescriptor?: NhlPeriodDescriptor;
  awayTeam: NhlTeamSummary;
  homeTeam: NhlTeamSummary;
  tvBroadcasts?: NhlBroadcast[];
}

export interface NhlClubScheduleResponse {
  previousSeason?: number;
  currentSeason?: number;
  games: NhlScheduleGame[];
}

/* -------------------------------------------------------------------------- */
/* Player Landing & Game Log                                                  */
/* -------------------------------------------------------------------------- */

export interface NhlPlayerDraftDetails {
  year?: number;
  teamAbbrev?: string;
  round?: number;
  pickInRound?: number;
  overallPick?: number;
  draftedFromTeam?: NhlLocalizedString;
  draftedFromLeagueAbbrev?: NhlLocalizedString;
}

export interface NhlPlayerStatLine {
  gamesPlayed?: number;
  goals?: number;
  assists?: number;
  points?: number;
  plusMinus?: number;
  pim?: number;
  powerPlayGoals?: number;
  powerPlayPoints?: number;
  shorthandedGoals?: number;
  gameWinningGoals?: number;
  otGoals?: number;
  shots?: number;
  shootingPctg?: number;
  avgToi?: string;
  faceoffWinningPctg?: number;
  // Goalie stats
  gamesStarted?: number;
  wins?: number;
  losses?: number;
  otLosses?: number;
  goalsAgainstAvg?: number;
  savePctg?: number;
  shutouts?: number;
  shotsAgainst?: number;
  goalsAgainst?: number;
}

export interface NhlPlayerSeasonTotal extends NhlPlayerStatLine {
  season: number;
  gameTypeId: number;
  leagueAbbrev: string;
  teamName?: NhlLocalizedString;
  teamCommonName?: NhlLocalizedString;
  sequence?: number;
}

export interface NhlPlayerGameLogEntry {
  teamScore?: number;
  opponentScore?: number;
  periodType?: string;
  gameId: number;
  gameDate: string;
  teamAbbrev?: string;
  homeRoadFlag?: "H" | "R" | string;
  opponentAbbrev?: string;
  goals?: number;
  assists?: number;
  points?: number;
  plusMinus?: number;
  pim?: number;
  powerPlayGoals?: number;
  shots?: number;
  shifts?: number;
  toi?: string;
  // Goalie game log fields
  decision?: string;
  shotsAgainst?: number;
  goalsAgainst?: number;
  savePctg?: number;
  shutouts?: number;
}

export interface NhlPlayerAward {
  logos?: { light?: string; dark?: string };
  years?: number[];
  description?: string;
  trophy?: NhlLocalizedString;
  seasons?: { seasonId?: number }[];
}

export interface NhlPlayerLandingResponse {
  isCaptain?: boolean;
  hasEdgeStats?: boolean;
  biography?: string;
  age?: number;
  ranks?: Partial<Record<keyof NhlPlayerStatLine, string>>;
  careerRanks?: Partial<Record<keyof NhlPlayerStatLine, string>>;
  recentTotals?: NhlPlayerStatLine & { record?: string; saves?: number };
  playerId: number;
  isActive?: boolean;
  currentTeamId?: number;
  currentTeamAbbrev?: string;
  fullTeamName?: NhlLocalizedString;
  teamCommonName?: NhlLocalizedString;
  firstName?: NhlLocalizedString;
  lastName?: NhlLocalizedString;
  sweaterNumber?: number;
  position?: string;
  headshot?: string;
  heroImage?: string;
  heightInInches?: number;
  heightInCentimeters?: number;
  weightInPounds?: number;
  weightInKilograms?: number;
  birthDate?: string;
  birthCity?: NhlLocalizedString;
  birthStateProvince?: NhlLocalizedString;
  birthCountry?: string;
  shootsCatches?: string;
  draftDetails?: NhlPlayerDraftDetails;
  inHHOF?: boolean;
  featuredStats?: {
    season?: number;
    regularSeason?: {
      subSeason?: NhlPlayerStatLine;
      career?: NhlPlayerStatLine;
    };
  };
  careerTotals?: {
    regularSeason?: NhlPlayerStatLine;
    playoffs?: NhlPlayerStatLine;
  };
  last5Games?: NhlPlayerGameLogEntry[];
  seasonTotals?: NhlPlayerSeasonTotal[];
  awards?: NhlPlayerAward[];
}

export interface NhlPlayerGameLogResponse {
  seasonId?: number;
  gameTypeId?: number;
  gameLog: NhlPlayerGameLogEntry[];
}
