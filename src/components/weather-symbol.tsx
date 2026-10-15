"use client";
import { weatherCondition } from "@/lib/weather/model";
import { useTranslation } from "./language-provider";
export function WeatherSymbol({ symbol }: { symbol?: number | null }) {
  const c = weatherCondition(symbol),
    tr = useTranslation();
  return (
    <span className="weather-symbol-wrap">
      <svg
        viewBox="0 0 64 64"
        width="48"
        height="48"
        aria-hidden="true"
        className={"weather-symbol weather-symbol-" + c.kind}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      >
        {c.kind === "unknown" ? (
          <path d="M28 22c0-8 14-8 14 0 0 5-7 5-7 11m0 8v1" />
        ) : c.kind === "clear" ? (
          c.night ? (
            <path d="M42 13a20 20 0 1 0 9 29A22 22 0 0 1 42 13Z" />
          ) : (
            <g className="weather-sun">
              <circle cx="32" cy="30" r="11" />
              <path d="M32 9v5m0 32v5M11 30h5m32 0h5M17 15l4 4m22 22 4 4M17 45l4-4m22-22 4-4" />
            </g>
          )
        ) : (
          <>
            <path d="M15 39a10 10 0 0 1 0-20 15 15 0 0 1 28-1 11 11 0 1 1 6 21Z" />
            {["rain", "storm"].includes(c.kind) && (
              <path
                className="weather-drops"
                d="m21 45-3 7m14-7-3 7m14-7-3 7"
              />
            )}
            {c.kind === "snow" && (
              <g className="weather-drops">
                <path d="M22 46v8m-4-4h8m13-4v8m-4-4h8" />
              </g>
            )}
            {c.kind === "fog" && <path d="M15 47h34m-29 7h24" />}
            {c.kind === "storm" && <path d="m37 24-7 10h8l-7 10" />}
          </>
        )}
      </svg>
      <small>{tr(c.label)}</small>
    </span>
  );
}
