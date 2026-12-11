"use client";

import { useState } from "react";
import { Bell, BellOff, BellRing, Send } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  triggerTestGoalAlert,
  updateGoalAlertsConfig,
  useGoalAlertsConfig,
} from "@/lib/goal-alerts";
import { getAllTeams } from "@/lib/teams";
import { cn } from "@/lib/utils";

const ALL_TEAMS = getAllTeams().sort((a, b) =>
  a.fullName.localeCompare(b.fullName)
);

export function GoalAlertsPopover() {
  const config = useGoalAlertsConfig();
  const [open, setOpen] = useState(false);
  const [permissionNote, setPermissionNote] = useState<string | null>(null);

  const handleToggleEnabled = () => {
    setPermissionNote(null);
    updateGoalAlertsConfig({ enabled: !config.enabled });
  };

  const handleToggleBrowserNotify = async () => {
    setPermissionNote(null);
    if (config.browserNotify) {
      updateGoalAlertsConfig({ browserNotify: false });
      return;
    }

    if (typeof window === "undefined" || !("Notification" in window)) {
      setPermissionNote("Browser notifications are not supported here.");
      return;
    }

    if (Notification.permission === "granted") {
      updateGoalAlertsConfig({ enabled: true, browserNotify: true });
      return;
    }

    if (Notification.permission === "denied") {
      setPermissionNote(
        "Blocked by browser settings. In-app banners still work."
      );
      return;
    }

    try {
      const result = await Notification.requestPermission();
      if (result === "granted") {
        updateGoalAlertsConfig({ enabled: true, browserNotify: true });
      } else {
        setPermissionNote("Permission declined. In-app banners still work.");
      }
    } catch {
      setPermissionNote("Could not request notification permission.");
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Live goal notifications"
              className="relative"
            >
              {config.enabled ? (
                <BellRing className="size-4 text-primary" />
              ) : (
                <Bell className="size-4" />
              )}
              {config.enabled && (
                <span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-emerald-500 ring-2 ring-card" />
              )}
            </Button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>
          {config.enabled
            ? `Goal alerts on (${config.teamFilter ?? "All games"})`
            : "Live goal alerts (Off)"}
        </TooltipContent>
      </Tooltip>

      <PopoverContent align="end" className="w-80 space-y-3.5 p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
              Live Goal Alerts
              <Badge
                variant={config.enabled ? "default" : "secondary"}
                className="h-4 px-1.5 text-[10px]"
              >
                {config.enabled ? "ON" : "OFF"}
              </Badge>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Opt-in banners whenever a score updates during live games.
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            variant={config.enabled ? "secondary" : "default"}
            className="h-7 shrink-0 px-2.5 text-xs"
            onClick={handleToggleEnabled}
          >
            {config.enabled ? (
              <>
                <BellOff className="mr-1 size-3" />
                Disable
              </>
            ) : (
              <>
                <BellRing className="mr-1 size-3" />
                Enable
              </>
            )}
          </Button>
        </div>

        {/* Team Scope */}
        <div className="space-y-1.5 border-t border-border/60 pt-3">
          <label
            htmlFor="goal-alert-team-filter"
            className="block text-xs font-medium text-foreground"
          >
            Games to watch
          </label>
          <select
            id="goal-alert-team-filter"
            value={config.teamFilter ?? "ALL"}
            onChange={(e) => {
              const val = e.target.value;
              updateGoalAlertsConfig({
                teamFilter: val === "ALL" ? null : val,
              });
            }}
            className="flex h-8 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="ALL">All live NHL games</option>
            {ALL_TEAMS.map((team) => (
              <option key={team.abbrev} value={team.abbrev}>
                {team.fullName} ({team.abbrev}) only
              </option>
            ))}
          </select>
        </div>

        {/* Browser Notifications */}
        <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-3">
          <div className="min-w-0">
            <div className="text-xs font-medium text-foreground">
              Browser desktop alerts
            </div>
            <div className="text-[11px] text-muted-foreground">
              Notify even when tab is in background
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={config.browserNotify}
            onClick={handleToggleBrowserNotify}
            className={cn(
              "relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors",
              config.browserNotify ? "bg-primary" : "bg-muted"
            )}
          >
            <span
              className={cn(
                "inline-block size-3.5 rounded-full bg-background shadow-xs transition-transform",
                config.browserNotify ? "translate-x-4.5" : "translate-x-1"
              )}
            />
          </button>
        </div>

        {permissionNote && (
          <p className="text-[11px] text-amber-600 dark:text-amber-400">
            {permissionNote}
          </p>
        )}

        {/* Test preview */}
        <div className="flex items-center justify-between border-t border-border/60 pt-2.5">
          <span className="text-[11px] text-muted-foreground">
            Preview alert banner
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 gap-1 px-2.5 text-xs"
            onClick={() => {
              triggerTestGoalAlert(config.teamFilter);
              setOpen(false);
            }}
          >
            <Send className="size-3" />
            Test Alert
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
