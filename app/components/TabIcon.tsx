"use client";

import { useEffect } from "react";

const SHUT = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><path d="M200 100C146 104 104 108 100 118C96 108 54 104 0 100C54 96 96 92 100 82C104 92 146 96 200 100Z" fill="#FF1BA8"/></svg>',
)}`;

export default function TabIcon() {
  useEffect(() => {
    let icon: HTMLLinkElement | null = null;
    const onChange = () => {
      icon?.remove();
      icon = null;
      if (!document.hidden) return;
      icon = document.createElement("link");
      icon.rel = "icon";
      icon.href = SHUT;
      document.head.append(icon);
    };
    document.addEventListener("visibilitychange", onChange);
    return () => {
      document.removeEventListener("visibilitychange", onChange);
      icon?.remove();
    };
  }, []);
  return null;
}
