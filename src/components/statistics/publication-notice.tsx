"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslation } from "@/components/language-provider";
import {
  hasNewPublication,
  type Publications,
} from "@/lib/statistics/publications";
export function PublicationNotice({ versions }: { versions: Publications }) {
  const tr = useTranslation();
  const router = useRouter();
  const signature = JSON.stringify(versions);
  const [current, setCurrent] = useState<{
    signature: string;
    versions: unknown;
  } | null>(null);
  const [pending, startTransition] = useTransition();
  useEffect(() => {
    const observe = (event: Event) => {
      const detail = (event as CustomEvent<unknown>).detail;
      if (!detail || typeof detail !== "object") return;
      const { dataset, from, to } = detail as Record<string, unknown>;
      if (
        typeof dataset !== "string" ||
        !Object.hasOwn(versions, dataset) ||
        versions[dataset] !== from ||
        typeof to !== "string" ||
        !to ||
        to === from
      )
        return;
      setCurrent({ signature, versions: { ...versions, [dataset]: to } });
    };
    window.addEventListener("suomihaku-publication-observed", observe);
    return () =>
      window.removeEventListener("suomihaku-publication-observed", observe);
  }, [signature, versions]);
  if (
    current?.signature !== signature ||
    !hasNewPublication(versions, current.versions)
  )
    return null;
  return (
    <aside className="publication-notice" role="status">
      <span>{tr("New published data is available.")}</span>
      <button
        type="button"
        disabled={pending}
        onClick={() => startTransition(() => router.refresh())}
      >
        {pending ? tr("Refreshing data…") : tr("Refresh data")}
      </button>
    </aside>
  );
}
