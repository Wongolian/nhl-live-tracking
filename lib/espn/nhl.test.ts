import { describe, expect, it } from "vitest";
import {
  classifyTransaction,
  isGamblingContent,
  normalizeEspnTeamAbbrev,
} from "./nhl";

describe("espn/nhl helpers", () => {
  it("filters out gambling and betting articles while keeping hockey news", () => {
    expect(
      isGamblingContent(["NHL betting odds and best bets for Friday"])
    ).toBe(true);
    expect(
      isGamblingContent(["Oilers vs Sabres puck line, moneyline & parlay picks"])
    ).toBe(true);
    expect(
      isGamblingContent([
        "McDavid scores twice as Oilers defeat Sabres",
        "https://www.espn.com/nhl/story/_/id/123",
      ])
    ).toBe(false);
    expect(
      isGamblingContent([
        "Fantasy hockey rankings: Werenski rises to No. 3",
        "Fantasy NHL",
      ])
    ).toBe(false);
  });

  it("classifies NHL transaction descriptions accurately", () => {
    expect(
      classifyTransaction("Activated F Danila Yurov from injured reserve.")
    ).toBe("injury");
    expect(
      classifyTransaction("Recalled D Mattias Havelid from San Jose (AHL).")
    ).toBe("recall");
    expect(classifyTransaction("Claimed F John Doe off waivers.")).toBe(
      "waivers"
    );
    expect(
      classifyTransaction("Traded a 2027 third-round pick to Toronto.")
    ).toBe("trade");
    expect(
      classifyTransaction("Signed C Connor McDavid to a 4-year extension.")
    ).toBe("signing");
  });

  it("normalizes ESPN team abbreviations to canonical NHL abbreviations", () => {
    expect(normalizeEspnTeamAbbrev("TB")).toBe("TBL");
    expect(normalizeEspnTeamAbbrev("LA")).toBe("LAK");
    expect(normalizeEspnTeamAbbrev("SJ")).toBe("SJS");
    expect(normalizeEspnTeamAbbrev("UTAH")).toBe("UTA");
    expect(normalizeEspnTeamAbbrev("EDM")).toBe("EDM");
  });
});
