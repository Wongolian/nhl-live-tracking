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
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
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

const ALL_TEAMS = [...getAllTeams()].sort((a, b) =>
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
                className="h-4 px-1.5 text-[0.625rem]"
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
          <span className="block text-xs font-medium text-foreground">
            Games to watch
          </span>
          <Select
            value={config.teamFilter ?? "ALL"}
            onValueChange={(val) =>
              updateGoalAlertsConfig({
                teamFilter: val === "ALL" ? null : val,
              })
            }
          >
            <SelectTrigger aria-label="Games to watch">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="ALL">All live NHL games</SelectItem>
                {ALL_TEAMS.map((team) => (
                  <SelectItem key={team.abbrev} value={team.abbrev}>
                    {team.fullName} ({team.abbrev}) only
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        {/* Browser Notifications */}
        <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-3">
          <div className="min-w-0">
            <div className="text-xs font-medium text-foreground">
              Browser desktop alerts
            </div>
            <div className="text-[0.6875rem] text-muted-foreground">
              Notify even when tab is in background
            </div>
          </div>
          <Switch
            aria-label="Browser desktop alerts"
            checked={config.browserNotify}
            onCheckedChange={() => void handleToggleBrowserNotify()}
          />
        </div>

        {/* Extra Live Alert Triggers */}
        <div className="space-y-2 border-t border-border/60 pt-3">
          <span className="block text-xs font-medium text-foreground">
            Additional live alerts
          </span>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">
              OT & Shootout start
            </span>
            <Switch
              aria-label="OT and shootout alerts"
              checked={config.otAlerts}
              onCheckedChange={(checked) =>
                updateGoalAlertsConfig({ otAlerts: checked })
              }
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">
              Close 3rd period (≤ 5 min)
            </span>
            <Switch
              aria-label="Close third period alerts"
              checked={config.closeGameAlerts}
              onCheckedChange={(checked) =>
                updateGoalAlertsConfig({ closeGameAlerts: checked })
              }
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">
              Power play alerts
            </span>
            <Switch
              aria-label="Power play alerts"
              checked={config.powerPlayAlerts}
              onCheckedChange={(checked) =>
                updateGoalAlertsConfig({ powerPlayAlerts: checked })
              }
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">
              Goal chime sound
            </span>
            <Switch
              aria-label="Goal chime sound"
              checked={config.soundEnabled}
              onCheckedChange={(checked) =>
                updateGoalAlertsConfig({ soundEnabled: checked })
              }
            />
          </div>
        </div>

        {permissionNote && (
          <p className="text-[0.6875rem] text-amber-600 dark:text-amber-400">
            {permissionNote}
          </p>
        )}

        {/* Test preview */}
        <div className="flex items-center justify-between border-t border-border/60 pt-2.5">
          <span className="text-[0.6875rem] text-muted-foreground">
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
