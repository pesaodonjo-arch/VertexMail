"use client";

import { useState } from "react";
import { colorFor, initialsOf } from "@/lib/profile";

/** Round profile picture; falls back to coloured initials when there's no photo (or it fails to load). */
export function Avatar({ src, name, size = 40, className }: { src?: string | null; name: string; size?: number; className?: string }) {
  const [failed, setFailed] = useState(false);
  const style = { width: size, height: size, minWidth: size };

  if (src && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt=""
        draggable={false}
        onError={() => setFailed(true)}
        style={style}
        className={`shrink-0 rounded-full bg-ink-100 object-cover ${className ?? ""}`}
      />
    );
  }
  return (
    <span
      aria-hidden
      style={{ ...style, backgroundColor: colorFor(name), fontSize: Math.max(11, Math.round(size * 0.4)) }}
      className={`inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold text-white ${className ?? ""}`}
    >
      {initialsOf(name)}
    </span>
  );
}
