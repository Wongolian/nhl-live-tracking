import type { CSSProperties } from "react";
import { getTeamPrimaryColor, getTeamSecondaryColor } from "./teams";

export function jersey(code?: string | null) {
  return {
    "--club": getTeamPrimaryColor(code),
    "--trim": getTeamSecondaryColor(code),
  } as CSSProperties;
}
