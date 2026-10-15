"use client";
import { useTranslation } from "@/components/language-provider";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, type ReactNode } from "react";

const destinations = [
  {
    path: "municipalities",
    label: "Municipality overviews",
    detail: "Explore people, work, housing and services in one place.",
    icon: "M3 21V7l9-4 9 4v14M9 21v-7h6v7",
  },
  {
    path: "statistics/compare",
    label: "Compare municipalities",
    detail: "Explore places side by side",
    icon: "M4 5h6v14H4zM14 5h6v14h-6z",
  },
  {
    path: "statistics",
    label: "Population & languages",
    detail: "Compare places, ages and mother tongues",
    icon: "M4 19V12h4v7m4 0V5h4v14m4 0V9",
  },
  {
    path: "statistics/origins",
    label: "Where people come from",
    detail: "Explore arrivals and countries of birth",
    icon: "M3 12h18m-6-6 6 6-6 6M3 5h6M3 19h6",
  },
  {
    path: "services",
    label: "Find services",
    detail: "Find organisations and ways to get help",
    icon: "M4 21V7l8-4 8 4v14M9 21v-6h6v6M8 9h1m6 0h1M8 12h1m6 0h1",
  },
];
export function ExploreNavigation({
  children,
  locale,
}: {
  children: ReactNode;
  locale: string;
}) {
  const tr = useTranslation();
  const pathname = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);
  const active = destinations.find(
    (item) =>
      pathname === `/${locale}/${item.path}` ||
      (item.path === "municipalities" &&
        pathname.startsWith(`/${locale}/municipalities/`)),
  );
  if (!active) return children;
  const links = () =>
    destinations.map((item) => (
      <Link
        key={item.path}
        href={`/${locale}/${item.path}`}
        aria-current={item === active ? "page" : undefined}
        onClick={() => dialog.current?.close()}
      >
        <svg
          viewBox="0 0 24 24"
          width="24"
          height="24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d={item.icon} />
        </svg>
        <span>
          <strong>{tr(item.label)}</strong>
          <small>{tr(item.detail)}</small>
        </span>
      </Link>
    ));
  return (
    <div className="explore-layout">
      <aside className="explore-rail">
        <nav aria-label={tr("Explore Finland")}>
          <p className="eyebrow">{tr("EXPLORE FINLAND")}</p>
          {links()}
        </nav>
      </aside>
      <div className="explore-content">
        <div className="explore-mobile-bar">
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => dialog.current?.showModal()}
          >
            <span aria-hidden="true">☰</span>
            {tr("Explore Finland")}
          </button>
          <span>{tr(active.label)}</span>
        </div>
        {children}
      </div>
      <dialog
        ref={dialog}
        className="explore-drawer"
        aria-labelledby="explore-title"
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
      >
        <div className="explore-drawer-inner">
          <div className="explore-drawer-heading">
            <h2 id="explore-title">{tr("Explore Finland")}</h2>
            <button
              type="button"
              aria-label={tr("Close Explore menu")}
              onClick={() => dialog.current?.close()}
            >
              ×
            </button>
          </div>
          <p>{tr("Choose what you’d like to discover.")}</p>
          <nav aria-label={tr("Explore Finland")}>{links()}</nav>
        </div>
      </dialog>
    </div>
  );
}
