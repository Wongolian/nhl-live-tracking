"use client";

import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";

const END_ZONE_CIRCLES: readonly [number, number][] = [
  [31, 20.5],
  [31, 64.5],
  [169, 20.5],
  [169, 64.5],
];

const NEUTRAL_DOTS: readonly [number, number][] = [
  [80, 20.5],
  [80, 64.5],
  [120, 20.5],
  [120, 64.5],
];

export interface NhlRinkSvgProps {
  ariaLabel: string;
  className?: string;
  centerLogo?: string | null;
  centerLogoOpacity?: number;
  leftBoardLabel?: string;
  rightBoardLabel?: string;
  rightGoalHighlight?: boolean;
  /** Extra SVG `<defs>` elements (e.g. goal-light radial gradients). */
  defsExtra?: ReactNode;
  /** Clipped SVG layers rendered beneath rink lines (e.g. attacking-zone tint). */
  underlay?: ReactNode;
  /** Clipped SVG layers rendered on top of the ice markings (shots, skaters, puck). */
  children?: ReactNode;
}

/**
 * Shared 200x85 ft NHL rulebook ice rink SVG with unique `useId()` clip paths,
 * goalie restricted trapezoids, truncated 6-ft creases, faceoff hash marks, and nets.
 */
export function NhlRinkSvg({
  ariaLabel,
  className,
  centerLogo,
  centerLogoOpacity = 0.28,
  leftBoardLabel,
  rightBoardLabel,
  rightGoalHighlight = false,
  defsExtra,
  underlay,
  children,
}: NhlRinkSvgProps) {
  const uid = useId();
  const clipId = `nhl-rink-clip-${uid}`;

  return (
    <svg
      viewBox="0 0 200 85"
      role="img"
      aria-label={ariaLabel}
      className={cn("h-auto w-full select-none", className)}
    >
      <defs>
        <clipPath id={clipId}>
          <rect x="0.75" y="0.75" width="198.5" height="83.5" rx="28" />
        </clipPath>
        {defsExtra}
      </defs>

      {/* Ice surface & outer boards */}
      <rect
        x="0.75"
        y="0.75"
        width="198.5"
        height="83.5"
        rx="28"
        className="fill-card stroke-border"
        strokeWidth="1.25"
      />

      <g clipPath={`url(#${clipId})`}>
        {underlay}

        {/* Goal lines (11 ft from each end board) */}
        <line
          x1="11"
          y1="0"
          x2="11"
          y2="85"
          stroke="#ef4444"
          strokeOpacity="0.45"
          strokeWidth="0.65"
        />
        <line
          x1="189"
          y1="0"
          x2="189"
          y2="85"
          stroke="#ef4444"
          strokeOpacity="0.45"
          strokeWidth="0.65"
        />

        {/* Goalie Restricted Area Trapezoids (18 ft at goal line -> 28 ft at end boards) */}
        <g
          stroke="#ef4444"
          strokeOpacity="0.4"
          strokeWidth="0.55"
          fill="none"
        >
          <line x1="11" y1="33.5" x2="0.75" y2="28.5" />
          <line x1="11" y1="51.5" x2="0.75" y2="56.5" />
          <line x1="189" y1="33.5" x2="199.25" y2="28.5" />
          <line x1="189" y1="51.5" x2="199.25" y2="56.5" />
        </g>

        {/* Blue lines (25 ft from center red line) */}
        <line
          x1="75"
          y1="0"
          x2="75"
          y2="85"
          stroke="#2563eb"
          strokeOpacity="0.48"
          strokeWidth="1.45"
        />
        <line
          x1="125"
          y1="0"
          x2="125"
          y2="85"
          stroke="#2563eb"
          strokeOpacity="0.48"
          strokeWidth="1.45"
        />

        {/* Center red line (classic NHL dashed stripe) */}
        <line
          x1="100"
          y1="0"
          x2="100"
          y2="85"
          stroke="#ef4444"
          strokeOpacity="0.46"
          strokeWidth="1.3"
          strokeDasharray="3 1.75"
        />

        {/* Referee's crease (10 ft semicircle at bottom center boards) */}
        <path
          d="M 90 84.25 A 10 10 0 0 1 110 84.25"
          fill="none"
          stroke="#ef4444"
          strokeOpacity="0.38"
          strokeWidth="0.55"
        />

        {/* Center ice faceoff circle */}
        <circle
          cx="100"
          cy="42.5"
          r="15"
          fill="none"
          stroke="#2563eb"
          strokeOpacity="0.36"
          strokeWidth="0.68"
        />
        <circle
          cx="100"
          cy="42.5"
          r="1.1"
          fill="#2563eb"
          fillOpacity="0.52"
        />

        {centerLogo && (
          <image
            href={centerLogo}
            x="87"
            y="29.5"
            width="26"
            height="26"
            opacity={centerLogoOpacity}
            preserveAspectRatio="xMidYMid meet"
          />
        )}

        {/* End-zone faceoff circles + hash marks + L-shaped restraining lines */}
        {END_ZONE_CIRCLES.map(([cx, cy]) => (
          <g key={`${cx}-${cy}`}>
            <circle
              cx={cx}
              cy={cy}
              r="15"
              fill="none"
              stroke="#ef4444"
              strokeOpacity="0.3"
              strokeWidth="0.58"
            />
            <g stroke="#ef4444" strokeOpacity="0.34" strokeWidth="0.52">
              <line x1={cx - 2.8} y1={cy - 15} x2={cx - 2.8} y2={cy - 17} />
              <line x1={cx + 2.8} y1={cy - 15} x2={cx + 2.8} y2={cy - 17} />
              <line x1={cx - 2.8} y1={cy + 15} x2={cx - 2.8} y2={cy + 17} />
              <line x1={cx + 2.8} y1={cy + 15} x2={cx + 2.8} y2={cy + 17} />
            </g>
            <g
              stroke="#ef4444"
              strokeOpacity="0.36"
              strokeWidth="0.48"
              fill="none"
            >
              <path d={`M ${cx - 4.5} ${cy - 1.5} H ${cx - 2} V ${cy - 3.5}`} />
              <path d={`M ${cx + 4.5} ${cy - 1.5} H ${cx + 2} V ${cy - 3.5}`} />
              <path d={`M ${cx - 4.5} ${cy + 1.5} H ${cx - 2} V ${cy + 3.5}`} />
              <path d={`M ${cx + 4.5} ${cy + 1.5} H ${cx + 2} V ${cy + 3.5}`} />
            </g>
            <circle
              cx={cx}
              cy={cy}
              r="1"
              fill="#ef4444"
              fillOpacity="0.5"
            />
          </g>
        ))}

        {/* Neutral zone faceoff dots */}
        {NEUTRAL_DOTS.map(([cx, cy]) => (
          <circle
            key={`${cx}-${cy}`}
            cx={cx}
            cy={cy}
            r="0.98"
            fill="#ef4444"
            fillOpacity="0.46"
          />
        ))}

        {/* Authentic NHL Goal Creases (Rule 1.7: 6ft radius arc truncated flat at ±4ft) */}
        <g>
          <path
            d="M 11 38.5 L 15.47 38.5 A 6 6 0 0 1 15.47 46.5 L 11 46.5 Z"
            fill="#38bdf8"
            fillOpacity="0.22"
            stroke="#ef4444"
            strokeOpacity="0.52"
            strokeWidth="0.52"
          />
          <line
            x1="15"
            y1="38.5"
            x2="15"
            y2="39.3"
            stroke="#ef4444"
            strokeOpacity="0.55"
            strokeWidth="0.45"
          />
          <line
            x1="15"
            y1="46.5"
            x2="15"
            y2="45.7"
            stroke="#ef4444"
            strokeOpacity="0.55"
            strokeWidth="0.45"
          />

          <path
            d="M 189 38.5 L 184.53 38.5 A 6 6 0 0 0 184.53 46.5 L 189 46.5 Z"
            fill="#38bdf8"
            fillOpacity="0.24"
            stroke="#ef4444"
            strokeOpacity="0.58"
            strokeWidth="0.55"
          />
          <line
            x1="185"
            y1="38.5"
            x2="185"
            y2="39.3"
            stroke="#ef4444"
            strokeOpacity="0.55"
            strokeWidth="0.45"
          />
          <line
            x1="185"
            y1="46.5"
            x2="185"
            y2="45.7"
            stroke="#ef4444"
            strokeOpacity="0.55"
            strokeWidth="0.45"
          />
        </g>

        {/* Authentic NHL Goal Nets (6ft mouth, rounded back) */}
        <g>
          <path
            d="M 11 39.5 L 8.1 40.2 Q 7.4 42.5 8.1 44.8 L 11 45.5 Z"
            fill="currentColor"
            fillOpacity="0.08"
            stroke="currentColor"
            strokeOpacity="0.48"
            strokeWidth="0.58"
          />
          <path
            d="M 189 39.5 L 191.9 40.2 Q 192.6 42.5 191.9 44.8 L 189 45.5 Z"
            fill={rightGoalHighlight ? "#ef4444" : "currentColor"}
            fillOpacity={rightGoalHighlight ? 0.3 : 0.1}
            stroke={rightGoalHighlight ? "#ef4444" : "currentColor"}
            strokeOpacity={rightGoalHighlight ? 0.9 : 0.55}
            strokeWidth="0.65"
          />
        </g>

        {leftBoardLabel && (
          <text
            x="5.2"
            y="42.5"
            textAnchor="middle"
            dominantBaseline="central"
            transform="rotate(-90 5.2 42.5)"
            className="fill-muted-foreground/50 text-[4.25px] font-black tracking-widest"
          >
            {leftBoardLabel}
          </text>
        )}
        {rightBoardLabel && (
          <text
            x="194.8"
            y="42.5"
            textAnchor="middle"
            dominantBaseline="central"
            transform="rotate(90 194.8 42.5)"
            className="fill-muted-foreground/50 text-[4.25px] font-black tracking-widest"
          >
            {rightBoardLabel}
          </text>
        )}

        {children}
      </g>
    </svg>
  );
}
