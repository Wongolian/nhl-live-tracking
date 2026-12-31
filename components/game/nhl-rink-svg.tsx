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
  centerLogoOpacity = 0.85,
  leftBoardLabel,
  rightBoardLabel,
  rightGoalHighlight = false,
  defsExtra,
  underlay,
  children,
}: NhlRinkSvgProps) {
  const uid = useId();
  const clipId = `nhl-rink-clip-${uid}`;
  const iceGradId = `nhl-ice-surface-${uid}`;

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
        <radialGradient id={iceGradId} cx="50%" cy="50%" r="65%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="72%" stopColor="#f8fafc" />
          <stop offset="100%" stopColor="#f1f5f9" />
        </radialGradient>
        {defsExtra}
      </defs>

      {/* Ice surface & outer boards */}
      <rect
        x="0.75"
        y="0.75"
        width="198.5"
        height="83.5"
        rx="28"
        fill={`url(#${iceGradId})`}
        stroke="#cbd5e1"
        strokeWidth="1.05"
      />

      <g clipPath={`url(#${clipId})`}>
        {underlay}

        {/* Goal lines (11 ft from each end board) */}
        <line
          x1="11"
          y1="0"
          x2="11"
          y2="85"
          stroke="#c8102e"
          strokeOpacity="0.88"
          strokeWidth="0.48"
        />
        <line
          x1="189"
          y1="0"
          x2="189"
          y2="85"
          stroke="#c8102e"
          strokeOpacity="0.88"
          strokeWidth="0.48"
        />

        {/* Goalie Restricted Area Trapezoids (18 ft at goal line -> 28 ft at end boards) */}
        <g
          stroke="#c8102e"
          strokeOpacity="0.82"
          strokeWidth="0.46"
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
          stroke="#1d4ed8"
          strokeOpacity="0.95"
          strokeWidth="1.4"
        />
        <line
          x1="125"
          y1="0"
          x2="125"
          y2="85"
          stroke="#1d4ed8"
          strokeOpacity="0.95"
          strokeWidth="1.4"
        />

        {/* Center red line (classic NHL red-and-white dashed stripe) */}
        <line
          x1="100"
          y1="0"
          x2="100"
          y2="85"
          stroke="#c8102e"
          strokeOpacity="0.94"
          strokeWidth="1.35"
        />
        <line
          x1="100"
          y1="0"
          x2="100"
          y2="85"
          stroke="#ffffff"
          strokeWidth="0.9"
          strokeDasharray="2.2 2.2"
        />

        {/* Referee's crease (10 ft semicircle at bottom center boards) */}
        <path
          d="M 90 84.25 A 10 10 0 0 1 110 84.25"
          fill="none"
          stroke="#c8102e"
          strokeOpacity="0.82"
          strokeWidth="0.46"
        />

        {/* Center ice faceoff circle */}
        <circle
          cx="100"
          cy="42.5"
          r="15"
          fill="none"
          stroke="#2563eb"
          strokeOpacity="0.86"
          strokeWidth="0.48"
        />

        {centerLogo && (
          <image
            href={centerLogo}
            x="86"
            y="28.5"
            width="28"
            height="28"
            opacity={centerLogoOpacity}
            preserveAspectRatio="xMidYMid meet"
          />
        )}

        <circle
          cx="100"
          cy="42.5"
          r="0.95"
          fill="#1d4ed8"
          fillOpacity="0.95"
        />

        {/* End-zone faceoff circles + hash marks + L-shaped restraining lines */}
        {END_ZONE_CIRCLES.map(([cx, cy]) => (
          <g key={`${cx}-${cy}`}>
            <circle
              cx={cx}
              cy={cy}
              r="15"
              fill="none"
              stroke="#c8102e"
              strokeOpacity="0.85"
              strokeWidth="0.46"
            />
            <g stroke="#c8102e" strokeOpacity="0.85" strokeWidth="0.42">
              <line x1={cx - 2.8} y1={cy - 15} x2={cx - 2.8} y2={cy - 17} />
              <line x1={cx + 2.8} y1={cy - 15} x2={cx + 2.8} y2={cy - 17} />
              <line x1={cx - 2.8} y1={cy + 15} x2={cx - 2.8} y2={cy + 17} />
              <line x1={cx + 2.8} y1={cy + 15} x2={cx + 2.8} y2={cy + 17} />
            </g>
            <g
              stroke="#c8102e"
              strokeOpacity="0.85"
              strokeWidth="0.42"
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
              r="1.05"
              fill="#c8102e"
              fillOpacity="0.95"
            />
          </g>
        ))}

        {/* Neutral zone faceoff dots */}
        {NEUTRAL_DOTS.map(([cx, cy]) => (
          <circle
            key={`${cx}-${cy}`}
            cx={cx}
            cy={cy}
            r="1.05"
            fill="#c8102e"
            fillOpacity="0.95"
          />
        ))}

        {/* Authentic NHL Goal Creases (Rule 1.7: 6ft radius arc truncated flat at ±4ft) */}
        <g>
          <path
            d="M 11 38.5 L 15.47 38.5 A 6 6 0 0 1 15.47 46.5 L 11 46.5 Z"
            fill="#dbeafe"
            fillOpacity="0.48"
            stroke="#c8102e"
            strokeOpacity="0.86"
            strokeWidth="0.48"
          />
          <line
            x1="15"
            y1="38.5"
            x2="15"
            y2="39.3"
            stroke="#c8102e"
            strokeOpacity="0.86"
            strokeWidth="0.42"
          />
          <line
            x1="15"
            y1="46.5"
            x2="15"
            y2="45.7"
            stroke="#c8102e"
            strokeOpacity="0.86"
            strokeWidth="0.42"
          />

          <path
            d="M 189 38.5 L 184.53 38.5 A 6 6 0 0 0 184.53 46.5 L 189 46.5 Z"
            fill="#dbeafe"
            fillOpacity="0.48"
            stroke="#c8102e"
            strokeOpacity="0.86"
            strokeWidth="0.48"
          />
          <line
            x1="185"
            y1="38.5"
            x2="185"
            y2="39.3"
            stroke="#c8102e"
            strokeOpacity="0.86"
            strokeWidth="0.42"
          />
          <line
            x1="185"
            y1="46.5"
            x2="185"
            y2="45.7"
            stroke="#c8102e"
            strokeOpacity="0.86"
            strokeWidth="0.42"
          />
        </g>

        {/* Authentic NHL Goal Nets (6ft mouth, rounded back) */}
        <g>
          <path
            d="M 11 39.5 L 8.1 40.2 Q 7.4 42.5 8.1 44.8 L 11 45.5 Z"
            fill="#e2e8f0"
            fillOpacity="0.6"
            stroke="#64748b"
            strokeOpacity="0.85"
            strokeWidth="0.58"
          />
          <path
            d="M 189 39.5 L 191.9 40.2 Q 192.6 42.5 191.9 44.8 L 189 45.5 Z"
            fill={rightGoalHighlight ? "#dc2626" : "#e2e8f0"}
            fillOpacity={rightGoalHighlight ? 0.35 : 0.6}
            stroke={rightGoalHighlight ? "#dc2626" : "#64748b"}
            strokeOpacity={rightGoalHighlight ? 0.95 : 0.85}
            strokeWidth="0.58"
          />
        </g>

        {leftBoardLabel && (
          <text
            x="5.2"
            y="42.5"
            textAnchor="middle"
            dominantBaseline="central"
            transform="rotate(-90 5.2 42.5)"
            fill="#0f172a"
            fontSize="4.6"
            fontWeight="800"
            letterSpacing="0.06em"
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
            fill="#0f172a"
            fontSize="4.6"
            fontWeight="800"
            letterSpacing="0.06em"
          >
            {rightBoardLabel}
          </text>
        )}

        {children}
      </g>
    </svg>
  );
}
