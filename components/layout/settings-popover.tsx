"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { useTheme } from "next-themes";
import {
  CloudDownload,
  CloudUpload,
  Download,
  Monitor,
  Moon,
  Settings,
  Star,
  Sun,
  Upload,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { setStoredFavoriteTeam, useFavoriteTeam } from "@/lib/favorites";
import {
  downloadSettingsBackup,
  importSettingsBackup,
} from "@/lib/settings-backup";
import {
  useLeagueScoringProfile,
  useWatchlist,
  useWatchlistCategories,
} from "@/lib/watchlist";
import {
  applyWidgetSyncPayload,
  fetchWidgetSync,
  hasCloudSyncData,
  publishWidgetSync,
  sanitizeSyncKey,
  setStoredWidgetSyncKey,
  useWidgetSyncKey,
} from "@/lib/widget-sync";
import { getAllTeams, getTeamLogoUrl } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";

const ALL_TEAMS = [...getAllTeams()].sort((a, b) =>
  a.fullName.localeCompare(b.fullName)
);

const THEME_OPTIONS = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
] as const;

function syncFavoriteToWidget(abbrev: string | null) {
  publishWidgetSync({ favoriteTeam: abbrev });
}

export function SettingsPopover() {
  const { theme, setTheme } = useTheme();
  const isDark = useIsDarkTheme();
  const favoriteTeam = useFavoriteTeam();
  const syncKey = useWidgetSyncKey();
  const watchlist = useWatchlist();
  const categories = useWatchlistCategories();
  const scoringProfile = useLeagueScoringProfile();
  const [syncKeyDraft, setSyncKeyDraft] = useState<string | null>(null);
  const [syncBusy, setSyncBusy] = useState<"pull" | "push" | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleCommitSyncKey = async (raw: string) => {
    const cleaned = sanitizeSyncKey(raw);
    setStoredWidgetSyncKey(cleaned);
    setSyncKeyDraft(null);
    if (!cleaned) {
      setSyncNotice("Cleared sync key.");
      return;
    }

    setSyncBusy("pull");
    const cloud = await fetchWidgetSync(cleaned);
    setSyncBusy(null);

    if (hasCloudSyncData(cloud)) {
      if (watchlist.length === 0) {
        applyWidgetSyncPayload(cloud!);
        setSyncNotice(
          `Pulled ${cloud!.watchlist.length} players${
            cloud!.favoriteTeam ? ` • ${cloud!.favoriteTeam}` : ""
          } from this server.`
        );
      } else {
        setSyncNotice(
          `This server has ${cloud!.watchlist.length} players, this device has ${watchlist.length}. Choose Pull or Push below.`
        );
      }
      return;
    }

    setSyncNotice(
      watchlist.length > 0
        ? `Key saved. Click Push to upload ${watchlist.length} players.`
        : "Key saved. No data saved on this server."
    );
  };

  const handleManualPull = async () => {
    if (!syncKey) return;
    setSyncBusy("pull");
    const cloud = await fetchWidgetSync(syncKey);
    setSyncBusy(null);
    if (!hasCloudSyncData(cloud)) {
      setSyncNotice("Nothing saved on this server for this key yet.");
      return;
    }
    const { playersApplied, favoriteTeamApplied } = applyWidgetSyncPayload(
      cloud!
    );
    setSyncNotice(
      `Pulled ${playersApplied} players${
        favoriteTeamApplied && cloud!.favoriteTeam
          ? ` • ${cloud!.favoriteTeam}`
          : ""
      } from this server.`
    );
  };

  const handleManualPush = async () => {
    if (!syncKey) return;
    setSyncBusy("push");
    const ok = await publishWidgetSync(
      {
        watchlist,
        categories,
        scoringProfile,
        favoriteTeam,
      },
      syncKey
    );
    setSyncBusy(null);
    setSyncNotice(
      ok
        ? `Pushed ${watchlist.length} players to this server.`
        : "Local push failed — check connection."
    );
  };

  const favLogo = favoriteTeam
    ? getTeamLogoUrl(favoriteTeam, isDark ? "dark" : "light")
    : null;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="App settings"
              className="relative"
            >
              <Settings className="size-4" />
              {favoriteTeam && (
                <span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-amber-400 ring-2 ring-card" />
              )}
            </Button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>
          Settings{favoriteTeam ? ` (${favoriteTeam})` : ""}
        </TooltipContent>
      </Tooltip>

      <PopoverContent align="end" className="w-72 space-y-4 p-4">
        <div>
          <div className="text-sm font-semibold text-foreground">
            Preferences
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Theme and favorite team settings.
          </p>
        </div>

        {/* Appearance */}
        <div className="flex flex-col gap-1.5">
          <div className="text-[0.6875rem] font-semibold uppercase tracking-wider text-muted-foreground">
            Appearance
          </div>
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            value={theme ?? "system"}
            onValueChange={(val) => {
              if (val) setTheme(val);
            }}
            className="w-full"
          >
            {THEME_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              return (
                <ToggleGroupItem
                  key={opt.value}
                  value={opt.value}
                  className={cn(
                    "flex-1 gap-1.5 text-xs font-semibold",
                    (theme ?? "system") === opt.value && "bg-accent text-accent-foreground"
                  )}
                >
                  <Icon className="size-3.5" />
                  {opt.label}
                </ToggleGroupItem>
              );
            })}
          </ToggleGroup>
        </div>

        {/* Favorite Team */}
        <div className="space-y-2 border-t border-border pt-3">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[0.6875rem] font-semibold uppercase tracking-wider text-muted-foreground">
              <Star className="size-3 fill-amber-400 text-amber-500" />
              Favorite Team
            </span>
            {favoriteTeam && (
              <div className="flex items-center gap-1">
                <Badge
                  variant="secondary"
                  className="h-5 gap-1 px-1.5 text-[0.6875rem] font-bold"
                >
                  {favLogo && (
                    <Image
                      src={favLogo}
                      alt={favoriteTeam}
                      width={14}
                      height={14}
                      className="size-3.5 object-contain"
                    />
                  )}
                  {favoriteTeam}
                </Badge>
                <button
                  type="button"
                  aria-label="Clear favorite team"
                  onClick={() => {
                    setStoredFavoriteTeam(null);
                    syncFavoriteToWidget(null);
                  }}
                  className="inline-flex size-5 cursor-pointer items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="size-3" />
                </button>
              </div>
            )}
          </div>

          <Select
            value={favoriteTeam ?? "NONE"}
            onValueChange={(val) => {
              const next = val === "NONE" ? null : val;
              setStoredFavoriteTeam(next);
              syncFavoriteToWidget(next);
            }}
          >
            <SelectTrigger aria-label="Choose favorite NHL team">
              <SelectValue placeholder="None selected" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="NONE">None selected</SelectItem>
                {ALL_TEAMS.map((t) => (
                  <SelectItem key={t.abbrev} value={t.abbrev}>
                    {t.abbrev} — {t.fullName}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        {/* Widget pairing */}
        <div className="space-y-2 border-t border-border pt-3">
          <div className="text-[0.6875rem] font-semibold uppercase tracking-wider text-muted-foreground">
            Widget Sync Key
          </div>
          <div className="flex items-center gap-1.5">
            <Input
              value={syncKeyDraft ?? syncKey ?? ""}
              placeholder="e.g. my-edge-key"
              aria-label="Widget sync key"
              onChange={(e) => setSyncKeyDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && syncKeyDraft !== null) {
                  e.preventDefault();
                  void handleCommitSyncKey(syncKeyDraft);
                }
              }}
              onBlur={() => {
                if (syncKeyDraft !== null) {
                  void handleCommitSyncKey(syncKeyDraft);
                }
              }}
              className="h-8 text-xs"
            />
            {syncKeyDraft !== null && (
              <Button
                type="button"
                size="xs"
                variant="secondary"
                disabled={syncBusy !== null}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => void handleCommitSyncKey(syncKeyDraft)}
                className="h-8 shrink-0 px-2.5 text-xs font-semibold"
              >
                Save
              </Button>
            )}
          </div>
          {syncKey && (
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={syncBusy !== null}
                onClick={() => void handleManualPull()}
                className="h-8 gap-1.5 text-xs font-semibold"
              >
                <CloudDownload className="size-3.5" />
                {syncBusy === "pull" ? "Pulling…" : "Pull"}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={syncBusy !== null}
                onClick={() => void handleManualPush()}
                className="h-8 gap-1.5 text-xs font-semibold"
              >
                <CloudUpload className="size-3.5" />
                {syncBusy === "push" ? "Pushing…" : "Push"}
              </Button>
            </div>
          )}
          {syncNotice && (
            <p className="text-[0.6875rem] font-medium text-primary">
              {syncNotice}
            </p>
          )}
          <p className="text-[0.625rem] text-muted-foreground">
            Pairs <span className="font-mono">/widget?sync=…</span> and devices
            on this server. Temporary data can be cleared on restart.
          </p>
        </div>

        {/* Backup / Restore */}
        <div className="space-y-2 border-t border-border pt-3">
          <div className="text-[0.6875rem] font-semibold uppercase tracking-wider text-muted-foreground">
            Backup & Restore
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                downloadSettingsBackup();
                setBackupNotice("Exported settings JSON.");
              }}
              className="h-8 gap-1.5 text-xs font-semibold"
            >
              <Download className="size-3.5" />
              Export
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              className="h-8 gap-1.5 text-xs font-semibold"
            >
              <Upload className="size-3.5" />
              Import
            </Button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              void file.text().then((text) => {
                const res = importSettingsBackup(text);
                setBackupNotice(res.message);
              });
            }}
          />
          {backupNotice && (
            <p className="text-[0.6875rem] text-muted-foreground">
              {backupNotice}
            </p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
