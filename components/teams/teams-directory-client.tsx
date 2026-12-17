"use client";
import { jersey } from "@/lib/jersey";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Star } from "lucide-react";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { setStoredFavoriteTeam, useFavoriteTeam } from "@/lib/favorites";
import type { NhlStandingsTeam } from "@/lib/nhl";
import { NHL_TEAMS, getTeamLogoUrl } from "@/lib/teams";

const options = ["All", "Eastern", "Western"].map((value) => ({
  value,
  label: value,
}));
function normalize(value: string) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
}

export function TeamsDirectoryClient({
  standings,
}: {
  standings: NhlStandingsTeam[];
}) {
  const [query, search] = useState("");
  const [region, choose] = useState("All");
  const favorite = useFavoriteTeam();
  const records = new Map(standings.map((s) => [s.teamAbbrev.default, s]));
  const teams = NHL_TEAMS.filter(
    (t) =>
      (region === "All" || region === t.conference) &&
      normalize([t.fullName, t.abbrev, t.division].join(" ")).includes(
        normalize(query),
      ),
  ).sort(
    (a, b) =>
      (records.get(a.abbrev)?.divisionSequence ?? 99) -
      (records.get(b.abbrev)?.divisionSequence ?? 99),
  );
  return (
    <div className="wrap">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="mr-auto">NHL Teams</h1>
        <SegmentedControl
          ariaLabel="Conference"
          value={region}
          onValueChange={choose}
          options={options}
        />
        <Input
          type="search"
          value={query}
          onChange={(e) => search(e.target.value)}
          placeholder="Find a team or division"
          aria-label="Find a team or division"
          className="sm:w-60"
        />
      </div>
      {!teams.length && <p className="py-8">No teams match your search.</p>}
      <div className="divisions">
        {["Atlantic", "Metropolitan", "Central", "Pacific"].map((name) => {
          const members = teams.filter((team) => team.division === name);
          return members.length ? (
            <section key={name}>
              <h2>
                {name}
                <span>{members[0].conference}</span>
              </h2>
              {members.map((t) => {
                const code = t.abbrev;
                const row = records.get(code);
                const pinned = favorite === code;
                return (
                  <div
                    className="directory-row"
                    style={jersey(code)}
                    key={code}
                  >
                    <Link prefetch={false} href={"/teams/" + code}>
                      <span>{row?.divisionSequence}</span>
                      <Image
                        src={getTeamLogoUrl(code, "dark")}
                        unoptimized
                        alt={code}
                        width={48}
                        height={48}
                      />
                      <div>
                        <strong>{t.fullName}</strong>
                        {row && (
                          <p>
                            {[row.wins, row.losses, row.otLosses].join("-")}{" "}
                            &nbsp; / &nbsp; {row.goalDifferential > 0 && "+"}
                            {row.goalDifferential} GD
                          </p>
                        )}
                      </div>
                      {row && <b className="ml-auto">{row.points} PTS</b>}
                    </Link>
                    <button
                      aria-label={"Favorite " + t.fullName}
                      aria-pressed={pinned}
                      onClick={() =>
                        setStoredFavoriteTeam(pinned ? null : code)
                      }
                    >
                      <Star size={16} fill={pinned ? "currentColor" : "none"} />
                    </button>
                  </div>
                );
              })}
            </section>
          ) : null;
        })}
      </div>
    </div>
  );
}
