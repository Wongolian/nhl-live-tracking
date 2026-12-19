// ==UserScript==
// @name         NHL Live — ESPN Fantasy 1-Click Sync
// @namespace    https://github.com/nhl-live-tracking
// @version      1.0.0
// @description  Adds a 1-click "Sync to NHL Live" button on ESPN Fantasy Hockey pages to import leagueId, seasonId, teamId, SWID, and espn_s2.
// @match        https://fantasy.espn.com/hockey/*
// @grant        GM_cookie
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_openInTab
// @run-at       document-idle
// ==/UserScript==

(function () {
  "use strict";

  const APP_URL_KEY = "nhl_live_app_url";
  const DEFAULT_APP_URL = "http://localhost:3000";

  function getAppUrl() {
    const saved =
      typeof GM_getValue === "function"
        ? GM_getValue(APP_URL_KEY, DEFAULT_APP_URL)
        : DEFAULT_APP_URL;
    return String(saved || DEFAULT_APP_URL).replace(/\/+$/, "");
  }

  function defaultSeasonYear() {
    const now = new Date();
    const y = now.getUTCFullYear();
    const m = now.getUTCMonth() + 1;
    return String(m >= 9 ? y + 1 : y);
  }

  function readDocumentCookie(name) {
    const match = document.cookie
      .split("; ")
      .find((row) => row.startsWith(`${name}=`));
    if (!match) return "";
    return decodeURIComponent(match.slice(name.length + 1));
  }

  function readEspnCookies() {
    return new Promise((resolve) => {
      if (typeof GM_cookie !== "undefined" && typeof GM_cookie.list === "function") {
        try {
          GM_cookie.list({ domain: "espn.com" }, (cookies, error) => {
            if (error || !Array.isArray(cookies)) {
              resolve({
                swid: readDocumentCookie("SWID"),
                espnS2: readDocumentCookie("espn_s2"),
                gmCookieAvailable: false,
              });
              return;
            }
            const swid =
              cookies.find((c) => c.name === "SWID")?.value ||
              readDocumentCookie("SWID");
            const espnS2 =
              cookies.find((c) => c.name === "espn_s2")?.value || "";
            resolve({ swid, espnS2, gmCookieAvailable: true });
          });
          return;
        } catch {
          // fall through to document.cookie
        }
      }
      resolve({
        swid: readDocumentCookie("SWID"),
        espnS2: readDocumentCookie("espn_s2"),
        gmCookieAvailable: false,
      });
    });
  }

  function encodeBase64Utf8(obj) {
    const json = JSON.stringify(obj);
    const bytes = new TextEncoder().encode(json);
    let bin = "";
    for (let i = 0; i < bytes.length; i++) {
      bin += String.fromCharCode(bytes[i]);
    }
    return btoa(bin);
  }

  function showToast(msg, isWarning) {
    const existing = document.getElementById("nhl-live-sync-toast");
    if (existing) existing.remove();
    const toast = document.createElement("div");
    toast.id = "nhl-live-sync-toast";
    toast.textContent = msg;
    Object.assign(toast.style, {
      position: "fixed",
      bottom: "74px",
      right: "20px",
      zIndex: "999999",
      maxWidth: "320px",
      padding: "10px 14px",
      borderRadius: "10px",
      fontFamily: "system-ui, -apple-system, sans-serif",
      fontSize: "12px",
      lineHeight: "1.4",
      color: "#f8fafc",
      background: isWarning ? "rgba(180, 83, 9, 0.95)" : "rgba(15, 23, 42, 0.94)",
      border: "1px solid rgba(255, 255, 255, 0.16)",
      boxShadow: "0 10px 30px rgba(0, 0, 0, 0.35)",
    });
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 5500);
  }

  function injectFloatingWidget() {
    if (document.getElementById("nhl-live-sync-pill")) return;

    const wrap = document.createElement("div");
    wrap.id = "nhl-live-sync-pill";
    Object.assign(wrap.style, {
      position: "fixed",
      bottom: "20px",
      right: "20px",
      zIndex: "999998",
      display: "inline-flex",
      alignItems: "center",
      gap: "4px",
      padding: "4px",
      borderRadius: "9999px",
      background: "rgba(9, 13, 22, 0.88)",
      backdropFilter: "blur(10px)",
      border: "1px solid rgba(255, 255, 255, 0.16)",
      boxShadow: "0 8px 24px rgba(0, 0, 0, 0.35)",
      fontFamily: "system-ui, -apple-system, sans-serif",
    });

    const syncBtn = document.createElement("button");
    syncBtn.type = "button";
    syncBtn.textContent = "Sync to NHL Live";
    Object.assign(syncBtn.style, {
      cursor: "pointer",
      border: "none",
      borderRadius: "9999px",
      padding: "7px 14px",
      fontSize: "12px",
      fontWeight: "700",
      color: "#ffffff",
      background: "#2563eb",
    });

    const gearBtn = document.createElement("button");
    gearBtn.type = "button";
    gearBtn.title = "Set NHL Live URL";
    gearBtn.textContent = "⚙";
    Object.assign(gearBtn.style, {
      cursor: "pointer",
      border: "none",
      borderRadius: "9999px",
      width: "28px",
      height: "28px",
      fontSize: "14px",
      color: "#cbd5e1",
      background: "transparent",
    });

    gearBtn.addEventListener("click", () => {
      const current = getAppUrl();
      const next = window.prompt(
        "Enter your NHL Live app URL (e.g. http://localhost:3000):",
        current
      );
      if (next && next.trim()) {
        const clean = next.trim().replace(/\/+$/, "");
        if (typeof GM_setValue === "function") {
          GM_setValue(APP_URL_KEY, clean);
        }
        showToast(`NHL Live target set to ${clean}`, false);
      }
    });

    syncBtn.addEventListener("click", async () => {
      const params = new URLSearchParams(window.location.search);
      const leagueId = params.get("leagueId") || "";
      if (!leagueId) {
        showToast(
          "Open an ESPN Fantasy Hockey league page (?leagueId=...) before syncing.",
          true
        );
        return;
      }

      const seasonId = params.get("seasonId") || defaultSeasonYear();
      const rawTeamId = params.get("teamId");
      const teamId = rawTeamId ? Number(rawTeamId) : null;
      const destination = getAppUrl();
      if (!window.confirm("Send league settings and available private ESPN credentials to " + destination +
          "? The app uses its server to load your league and keeps private settings for this tab by default.")) return;
      const { swid, espnS2 } = await readEspnCookies();

      const payload = {
        leagueId,
        seasonId,
        teamId: Number.isFinite(teamId) ? teamId : null,
        swid,
        espnS2,
      };

      const encoded = encodeBase64Utf8(payload);
      const targetUrl = `${destination}/fantasy#espnSync=${encoded}`;

      if (!espnS2) {
        showToast(
          "espn_s2 is HttpOnly — opened NHL Live with leagueId & SWID. Enable Tampermonkey Beta for automatic espn_s2, or set league to Public.",
          true
        );
      } else {
        showToast("Synced ESPN league & cookies to NHL Live.", false);
      }

      if (typeof GM_openInTab === "function") {
        GM_openInTab(targetUrl, { active: true });
      } else {
        window.open(targetUrl, "_blank", "noopener,noreferrer");
      }
    });

    wrap.appendChild(syncBtn);
    wrap.appendChild(gearBtn);
    document.body.appendChild(wrap);
  }

  injectFloatingWidget();
})();
