"use client";
import { useEffect, useState, type ReactNode } from "react";
export function MapHover({
  children,
  describe,
}: {
  children: ReactNode;
  describe: (code: string) => {
    name: string;
    metric: string;
    value: string;
    year: string;
  };
}) {
  const [hover, setHover] = useState<{
    code: string;
    x: number;
    y: number;
  } | null>(null);
  useEffect(() => {
    if (!hover) return;
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === "Escape") setHover(null);
    };
    window.addEventListener("keydown", dismiss);
    return () => window.removeEventListener("keydown", dismiss);
  }, [hover]);
  return (
    <div
      className="map-interaction"
      onPointerMove={(e) => {
        if (e.pointerType === "touch") return;
        const path = (e.target as Element).closest("[data-area]"),
          code = path?.getAttribute("data-area");
        if (!code) {
          setHover(null);
          return;
        }
        const rect = e.currentTarget.getBoundingClientRect();
        setHover({
          code,
          x: Math.max(
            8,
            Math.min(e.clientX - rect.left + 16, rect.width - 248),
          ),
          y: Math.max(
            8,
            Math.min(e.clientY - rect.top + 16, rect.height - 112),
          ),
        });
      }}
      onPointerLeave={() => setHover(null)}
      onKeyDown={(e) => {
        if (e.key === "Escape") setHover(null);
      }}
    >
      {children}
      {hover && (
        <div
          className="map-tooltip"
          role="tooltip"
          onPointerMove={(event) => event.stopPropagation()}
          style={{ left: hover.x, top: hover.y }}
        >
          <strong>{describe(hover.code).name}</strong>
          <span>
            {describe(hover.code).metric} · {describe(hover.code).year}
          </span>
          <b>{describe(hover.code).value}</b>
        </div>
      )}
    </div>
  );
}
