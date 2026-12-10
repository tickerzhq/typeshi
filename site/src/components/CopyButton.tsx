"use client";

import { useState } from "react";

export default function CopyButton({ text, className, label = "install command" }: { text: string; className?: string; label?: string }) {
  const [status, setStatus] = useState("copy");
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setStatus("copied");
        } catch {
          setStatus("copy failed");
        }
        setTimeout(() => setStatus("copy"), 1600);
      }}
    >
      <span aria-live="polite">{status}</span>
      <span className="visually-hidden"> {label}</span>
    </button>
  );
}
