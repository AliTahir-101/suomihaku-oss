import type { ReactNode } from "react";
export function AdminSection({
  id,
  title,
  children,
  open = false,
}: {
  id: string;
  title: string;
  children: ReactNode;
  open?: boolean;
}) {
  return (
    <details id={id} className="admin-section" open={open}>
      <summary>{title}</summary>
      <div className="admin-section-content">{children}</div>
    </details>
  );
}
