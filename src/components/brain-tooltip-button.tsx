"use client";
import { useId, useState, type ButtonHTMLAttributes } from "react";
import { createPortal } from "react-dom";

export function BrainTooltipButton({ label, children, ...props }: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "title"> & { label: string }) {
  const id = useId();
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null);
  function show(button: HTMLButtonElement) {
    const box = button.getBoundingClientRect();
    setPosition({ left: Math.max(112, Math.min(window.innerWidth - 112, box.left + box.width / 2)), top: box.top - 6 });
  }
  return <>
    <button {...props} aria-label={label} aria-describedby={position ? id : undefined}
      onMouseEnter={event => { props.onMouseEnter?.(event); show(event.currentTarget); }}
      onMouseLeave={event => { props.onMouseLeave?.(event); setPosition(null); }}
      onFocus={event => { props.onFocus?.(event); if(event.currentTarget.matches(":focus-visible")) show(event.currentTarget); }}
      onBlur={event => { props.onBlur?.(event); setPosition(null); }}
      onClick={event => { setPosition(null); props.onClick?.(event); }}
      onKeyDown={event => { if(event.key === "Escape") setPosition(null); props.onKeyDown?.(event); }}
    >{children}</button>
    {position && createPortal(<span id={id} role="tooltip" className="brain-control-tooltip" style={position}>{label}</span>, document.body)}
  </>;
}
