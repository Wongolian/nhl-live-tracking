"use client";

import { useMemo, useRef, useState } from "react";
import {
  BellRing,
  Download,
  Moon,
  Star,
  Sun,
  Upload,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { TeamLogoBadge } from "@/components/ui/team-logo-badge";
import { setStoredFavoriteTeam } from "@/lib/favorites";
import {
  triggerTestGoalAlert,
  updateGoalAlertsConfig,
  type GoalAlertsConfig,
} from "@/lib/goal-alerts";
import {
  downloadSettingsBackup,
  importSettingsBackup,
} from "@/lib/settings-backup";
import { getAllTeams, getTeamByAbbrev } from "@/lib/teams";
import { cn } from "@/lib/utils";
import {
  publishWidgetSync,
  setStoredWidgetSyncKey,
  useWidgetSyncKey,
} from "@/lib/widget-sync";

export type WidgetDensity = "standard" | "compact";

interface WidgetSettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isDark: boolean;
  effectiveFavoriteTeam: string | null;
  density: WidgetDensity;
  onDensityChange: (density: WidgetDensity) => void;
  alertsConfig: GoalAlertsConfig;
  urlSyncKey: string | null;
}

export function WidgetSettingsDialog({
  open,
  onOpenChange,
  isDark,
  effectiveFavoriteTeam,
  density,
  onDensityChange,
  alertsConfig,
  urlSyncKey,
}: WidgetSettingsDialogProps) {
  const { setTheme } = useTheme();
  const storedSyncKey = useWidgetSyncKey();
  const activeSyncKey = urlSyncKey ?? storedSyncKey;
  const [favPickerOpen, setFavPickerOpen] = useState(false);
  const [syncKeyDraft, setSyncKeyDraft] = useState<string | null>(null);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const backupFileRef = useRef<HTMLInputElement>(null);

  const allTeams = useMemo(() => getAllTeams(), []);

  const alertMode: "off" | "fav" | "all" = !alertsConfig.enabled
    ? "off"
    : alertsConfig.teamFilter
      ? "fav"
      : "all";

  const handleSelectFavorite = (abbrev: string | null) => {
    setStoredFavoriteTeam(abbrev);
    publishWidgetSync({ favoriteTeam: abbrev }, activeSyncKey);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent showCloseButton={false} className="device-settings">
          <DialogHeader className="flex-row items-center justify-between gap-2 space-y-0">
            <div>
              <DialogTitle className="text-base font-bold">
                Display settings
              </DialogTitle>
              <DialogDescription className="text-xs">
                Customize display, favorite club, sync key, and live alerts.
              </DialogDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="h-10 touch-manipulation gap-1.5 px-3"
            >
              <X className="size-4" />
              Close
            </Button>
          </DialogHeader>

          <div className="device-options">
            {/* Appearance */}
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Appearance
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant={!isDark ? "secondary" : "outline"}
                  onClick={() => setTheme("light")}
                  className="h-11 touch-manipulation gap-2 font-semibold"
                >
                  <Sun className="size-4" />
                  Light Mode
                </Button>
                <Button
                  type="button"
                  variant={isDark ? "secondary" : "outline"}
                  onClick={() => setTheme("dark")}
                  className="h-11 touch-manipulation gap-2 font-semibold"
                >
                  <Moon className="size-4" />
                  Dark Mode
                </Button>
              </div>
            </div>

            {/* Favorite Team */}
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Favorite Team (Pinned First)
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setFavPickerOpen(true)}
                  className="h-11 flex-1 touch-manipulation justify-between px-3.5 font-bold"
                >
                  <span className="flex items-center gap-2">
                    <Star
                      className={cn(
                        "size-4",
                        effectiveFavoriteTeam
                          ? "fill-amber-400 text-amber-500"
                          : "text-muted-foreground",
                      )}
                    />
                    {effectiveFavoriteTeam
                      ? `${effectiveFavoriteTeam} — ${getTeamByAbbrev(effectiveFavoriteTeam)?.commonName ?? ""}`
                      : "Choose Favorite Team"}
                  </span>
                  <span className="text-xs font-semibold text-primary">
                    Change
                  </span>
                </Button>
                {effectiveFavoriteTeam && (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => handleSelectFavorite(null)}
                    className="h-11 touch-manipulation px-3 text-xs font-semibold"
                  >
                    Clear
                  </Button>
                )}
              </div>
            </div>

            {/* Grid Card Density */}
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Scoreboard Density
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant={density === "standard" ? "secondary" : "outline"}
                  onClick={() => onDensityChange("standard")}
                  className="h-11 touch-manipulation font-semibold"
                >
                  Standard (Large)
                </Button>
                <Button
                  type="button"
                  variant={density === "compact" ? "secondary" : "outline"}
                  onClick={() => onDensityChange("compact")}
                  className="h-11 touch-manipulation font-semibold"
                >
                  Compact (Dense)
                </Button>
              </div>
            </div>

            {/* Sync Key */}
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Widget Sync Key (Multi-Device)
              </div>
              <Input
                value={syncKeyDraft ?? activeSyncKey ?? ""}
                placeholder="Optional key (e.g. my-edge-key)"
                aria-label="Widget sync key"
                disabled={!!urlSyncKey}
                onChange={(e) => setSyncKeyDraft(e.target.value)}
                onBlur={() => {
                  if (syncKeyDraft !== null) {
                    setStoredWidgetSyncKey(syncKeyDraft || null);
                    setSyncKeyDraft(null);
                  }
                }}
                className="h-10 text-sm"
              />
              <p className="text-xs text-muted-foreground">
                {urlSyncKey
                  ? "The address sets this key ("
                  : "Match the same key on your main browser (or "}
                <span className="font-mono">?sync=…</span>) to isolate your
                roster &amp; favorite team on this server. Storage is temporary.
              </p>
            </div>

            <Separator />

            {/* Live Goal Alerts */}
            <div className="space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Live Goal Alerts
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    {
                      id: "off",
                      label: "Off",
                      onSelect: () =>
                        updateGoalAlertsConfig({ enabled: false }),
                    },
                    {
                      id: "fav",
                      label: effectiveFavoriteTeam
                        ? `${effectiveFavoriteTeam} Only`
                        : "Fav Only",
                      disabled: !effectiveFavoriteTeam,
                      onSelect: () =>
                        updateGoalAlertsConfig({
                          enabled: true,
                          teamFilter: effectiveFavoriteTeam,
                        }),
                    },
                    {
                      id: "all",
                      label: "All Live",
                      onSelect: () =>
                        updateGoalAlertsConfig({
                          enabled: true,
                          teamFilter: null,
                        }),
                    },
                  ] as const
                ).map((opt) => (
                  <Button
                    key={opt.id}
                    type="button"
                    disabled={"disabled" in opt && opt.disabled}
                    variant={alertMode === opt.id ? "secondary" : "outline"}
                    onClick={() => opt.onSelect()}
                    className="h-11 touch-manipulation text-xs font-bold"
                  >
                    {opt.label}
                  </Button>
                ))}
              </div>

              <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/25 px-4 py-3">
                <div className="flex items-center gap-2.5">
                  {alertsConfig.soundEnabled ? (
                    <Volume2 className="size-4 text-primary" />
                  ) : (
                    <VolumeX className="size-4 text-muted-foreground" />
                  )}
                  <div>
                    <div className="text-sm font-bold text-foreground">
                      Goal Chime Sound
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Play a subtle chime when a goal drops
                    </div>
                  </div>
                </div>
                <Switch
                  checked={alertsConfig.soundEnabled}
                  onCheckedChange={(checked) =>
                    updateGoalAlertsConfig({ soundEnabled: checked })
                  }
                  aria-label="Toggle goal chime sound"
                />
              </div>

              <div className="space-y-2 rounded-xl border border-border bg-muted/25 px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-foreground">
                    OT &amp; Shootout Start Alerts
                  </span>
                  <Switch
                    checked={alertsConfig.otAlerts}
                    onCheckedChange={(checked) =>
                      updateGoalAlertsConfig({ otAlerts: checked })
                    }
                    aria-label="Toggle OT and shootout alerts"
                  />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-foreground">
                    Close 3rd Period (≤ 5 min)
                  </span>
                  <Switch
                    checked={alertsConfig.closeGameAlerts}
                    onCheckedChange={(checked) =>
                      updateGoalAlertsConfig({ closeGameAlerts: checked })
                    }
                    aria-label="Toggle close third period alerts"
                  />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-foreground">
                    Power Play Alerts
                  </span>
                  <Switch
                    checked={alertsConfig.powerPlayAlerts}
                    onCheckedChange={(checked) =>
                      updateGoalAlertsConfig({ powerPlayAlerts: checked })
                    }
                    aria-label="Toggle power play alerts"
                  />
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  onOpenChange(false);
                  triggerTestGoalAlert(
                    alertMode === "fav" ? effectiveFavoriteTeam : null,
                  );
                }}
                className="h-11 w-full touch-manipulation gap-2 font-semibold"
              >
                <BellRing className="size-4" />
                Preview goal alert
              </Button>
            </div>

            <Separator />

            {/* Settings Backup & Restore */}
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Backup &amp; Restore Preferences
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    downloadSettingsBackup();
                    setBackupNotice("Exported settings JSON.");
                  }}
                  className="h-11 touch-manipulation gap-2 font-semibold"
                >
                  <Download className="size-4" />
                  Export JSON
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => backupFileRef.current?.click()}
                  className="h-11 touch-manipulation gap-2 font-semibold"
                >
                  <Upload className="size-4" />
                  Import JSON
                </Button>
              </div>
              <input
                ref={backupFileRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  void file.text().then((text) => {
                    if (!window.confirm("Replace included settings with this backup and sync to paired displays?")) return;
                    const res = importSettingsBackup(text);
                    setBackupNotice(res.message);
              void res.sync?.then(ok => setBackupNotice(ok ? "Settings restored and synced." : "Restored locally. Sync failed. Retry in pairing settings."));
                  });
                }}
              />
              {backupNotice && (
                <p role="status" className="text-xs text-muted-foreground">{backupNotice}</p>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Touch-Friendly 32-Team Crest Picker Dialog */}
      <Dialog open={favPickerOpen} onOpenChange={setFavPickerOpen}>
        <DialogContent showCloseButton={false} className="device-settings">
          <DialogHeader className="flex-row items-center justify-between gap-2 space-y-0">
            <div>
              <DialogTitle className="text-base font-bold">
                Pin Favorite Team
              </DialogTitle>
              <DialogDescription className="text-xs">
                Tap a club to pin its game to the front of the widget.
              </DialogDescription>
            </div>
            <div className="flex items-center gap-2">
              {effectiveFavoriteTeam && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    handleSelectFavorite(null);
                    setFavPickerOpen(false);
                  }}
                  className="h-10 touch-manipulation px-3 text-xs font-semibold"
                >
                  Clear
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                onClick={() => setFavPickerOpen(false)}
                className="h-10 touch-manipulation gap-1.5 px-3"
              >
                <X className="size-4" />
                Close
              </Button>
            </div>
          </DialogHeader>

          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-8">
            {allTeams.map((t) => {
              const selected = effectiveFavoriteTeam === t.abbrev;
              return (
                <button
                  key={t.abbrev}
                  type="button"
                  onClick={() => {
                    handleSelectFavorite(t.abbrev);
                    setFavPickerOpen(false);
                  }}
                  className={cn(
                    "flex min-h-20 touch-manipulation flex-col items-center justify-center gap-1 rounded-xl border p-2 text-center transition-transform active:scale-95",
                    selected
                      ? "border-amber-400 bg-amber-500/10 ring-1 ring-amber-400/50"
                      : "border-border bg-card hover:border-primary/50 hover:bg-muted/40",
                  )}
                >
                  <TeamLogoBadge abbrev={t.abbrev} size="md" />
                  <span className="text-xs font-extrabold tracking-tight text-foreground">
                    {t.abbrev}
                  </span>
                </button>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
