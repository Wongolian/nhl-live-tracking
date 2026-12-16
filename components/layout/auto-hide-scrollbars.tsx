"use client";

import { useEffect } from "react";

/**
 * Tracks active scroll events across the document (including nested scrollable
 * containers via capture) and sets `data-scrolling="true"` for 800ms so
 * scrollbars remain hidden at rest and appear only while scrolling.
 */
export function AutoHideScrollbars() {
  useEffect(() => {
    const timers = new Map<HTMLElement, number>();

    const handleScroll = (event: Event) => {
      const target = event.target;
      const el =
        target instanceof HTMLElement ? target : document.documentElement;
      el.setAttribute("data-scrolling", "true");

      const prevTimer = timers.get(el);
      if (prevTimer != null) {
        window.clearTimeout(prevTimer);
      }
      const nextTimer = window.setTimeout(() => {
        el.removeAttribute("data-scrolling");
        timers.delete(el);
      }, 800);
      timers.set(el, nextTimer);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    document.addEventListener("scroll", handleScroll, {
      capture: true,
      passive: true,
    });

    return () => {
      window.removeEventListener("scroll", handleScroll);
      document.removeEventListener("scroll", handleScroll, { capture: true });
      for (const [el, timerId] of timers.entries()) {
        window.clearTimeout(timerId);
        el.removeAttribute("data-scrolling");
      }
      timers.clear();
    };
  }, []);

  return null;
}
