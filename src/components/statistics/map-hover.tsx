"use client";
import { ChartTooltip } from "./chart-tooltip";
import type { ReactNode } from "react";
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
  return (
    <ChartTooltip selector="[data-area]" describe={describe}>
      {children}
    </ChartTooltip>
  );
}
