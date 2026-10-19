"use client";
import { useEffect, useState, type ReactNode } from "react";

export function BackToTop({ children }: { children: ReactNode }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const update = () => {
      const page = document.scrollingElement;
      setVisible(!!page && page.scrollHeight > page.clientHeight + 2 && window.scrollY > 200);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(document.body);
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);
  return visible ? children : null;
}
