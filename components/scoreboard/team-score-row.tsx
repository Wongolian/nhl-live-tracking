import Image from "next/image";
import { Star } from "lucide-react";
import type { NhlTeamSummary } from "@/lib/nhl";
import { getTeamByAbbrev, getTeamLogoUrl } from "@/lib/teams";

export function TeamSide({
  team,
  favorite,
  follow,
  upcoming,
  dark,
}: {
  team: NhlTeamSummary;
  favorite: boolean;
  follow: (code: string) => void;
  upcoming: boolean;
  dark: boolean;
}) {
  const code = team.abbrev;
  return (
    <div className="club">
      <Image
        unoptimized
        src={getTeamLogoUrl(code, dark ? "dark" : "light")}
        alt={code}
        width={76}
        height={76}
      />
      <div>
        <strong>
          {team.commonName?.default ??
            getTeamByAbbrev(code)?.commonName ??
            code}
        </strong>
        <button
          aria-pressed={favorite}
          aria-label={"Favorite " + code}
          onClick={() => follow(code)}
        >
          <Star size={13} fill={favorite ? "currentColor" : "none"} />
        </button>
      </div>
      <small>
        {upcoming ? team.record : team.sog != null ? team.sog + " SOG" : ""}
      </small>
    </div>
  );
}
