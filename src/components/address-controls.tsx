"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslation } from "./language-provider";
export function AddressControls({
  recordKey,
  revision,
  canApprove,
  canRollback,
}: {
  recordKey: string;
  revision: string;
  canApprove: boolean;
  canRollback: boolean;
}) {
  const tr = useTranslation(),
    router = useRouter();
  const [pending, setPending] = useState(false),
    [message, setMessage] = useState("");
  async function act(action: string) {
    setPending(true);
    setMessage("");
    try {
      const r = await fetch("/api/admin/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: recordKey, revision, action }),
      });
      if (!r.ok) throw Error();
      setMessage(tr("Address review saved."));
      router.refresh();
    } catch {
      setMessage(
        tr("Could not verify or save this address. Reload and try again."),
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="admin-actions">
      {canApprove && (
        <button
          className="primary-button"
          disabled={pending}
          onClick={() => void act("approve")}
        >
          {tr("Test and approve")}
        </button>
      )}
      <button
        className="text-link"
        disabled={pending}
        onClick={() => void act("dismiss")}
      >
        {tr("Dismiss notice")}
      </button>
      {canRollback && (
        <button
          className="text-link"
          disabled={pending}
          onClick={() => void act("rollback")}
        >
          {tr("Restore original address")}
        </button>
      )}
      <p role="status">{pending ? tr("Checking…") : message}</p>
    </div>
  );
}
