export function BrainChatControlIcon({ kind }: { kind: "open" | "close" | "clear" | "download" | "stop" }) {
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    {kind === "open" && <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l-3 2 2-6a8.5 8.5 0 1 1 18-4.5Z" />}
    {kind === "stop" && <rect x="6" y="6" width="12" height="12" rx="1.5" fill="currentColor" stroke="none" />}
    {kind === "close" && <path d="m6 6 12 12M18 6 6 18" />}
    {kind === "clear" && <><path d="M3 6h18M9 6V4h6v2M5 6l1 14h12l1-14M10 10v6M14 10v6" /></>}
    {kind === "download" && <><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5" /></>}
  </svg>;
}
