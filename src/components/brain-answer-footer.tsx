"use client";
import { useId, useState, type ReactNode } from "react";

export function BrainAnswerFooter({ summary, actions, children }: {
  summary?: string;
  actions: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return <div className="brain-answer-footer" data-open={open || undefined}>
    <div className="brain-answer-footer-row">
      {summary && <button className="brain-sources-toggle" type="button"
        aria-expanded={open} aria-controls={id} onClick={() => setOpen(value => !value)}>
        <span aria-hidden="true">{open ? "▾" : "▸"}</span> {summary}
      </button>}
      {actions}
    </div>
    {summary && <div id={id} className="brain-answer-source-details" hidden={!open}>{children}</div>}
  </div>;
}
