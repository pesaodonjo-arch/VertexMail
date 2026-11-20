"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, ExternalLink, Link2, Type } from "lucide-react";
import { copyText } from "@/lib/clipboard";

const URL_RE = /(https?:\/\/[^\s<>()]+[^\s<>().,;:!?'")\]])/g;
const LONG_PRESS_MS = 500;

interface LinkTarget {
  href: string;
  text: string;
}

/** Plain-text emails: turn bare URLs into real links. */
function Linkified({ text }: { text: string }) {
  const parts = text.split(URL_RE);
  return (
    <>
      {parts.map((p, i) =>
        i % 2 === 1 ? (
          <a key={i} href={p} className="break-all text-brand-700 underline">
            {p}
          </a>
        ) : (
          <span key={i}>{p}</span>
        )
      )}
    </>
  );
}

/**
 * Renders an email body so that:
 *  - text can be selected and copied (long-press on mobile),
 *  - long-pressing a link opens a small sheet: Open / Copy link / Copy link text,
 *  - links open outside the app instead of replacing the mail screen,
 *  - a "Copy text" button copies the whole message.
 */
export function MessageBody({ html, text, className }: { html?: string | null; text?: string | null; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const longPressed = useRef(false);
  const [target, setTarget] = useState<LinkTarget | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);

  // Open web links in a new window/external browser (keeps the app on the mail screen).
  useEffect(() => {
    ref.current?.querySelectorAll<HTMLAnchorElement>("a[href]").forEach((a) => {
      if (/^https?:/i.test(a.href)) {
        a.target = "_blank";
        a.rel = "noopener noreferrer";
      }
    });
  }, [html, text]);

  const anchorFrom = (el: EventTarget | null) => (el as HTMLElement | null)?.closest?.("a[href]") as HTMLAnchorElement | null;

  const openSheet = (a: HTMLAnchorElement) => {
    longPressed.current = true;
    setTarget({ href: a.href, text: (a.textContent ?? "").trim() });
  };

  const clear = () => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = undefined;
  };

  const say = (msg: string) => {
    setFlash(msg);
    window.setTimeout(() => setFlash(null), 1600);
  };

  const copy = async (value: string, label: string) => {
    const ok = await copyText(value);
    say(ok ? `${label} copied` : "Couldn't copy");
    setTarget(null);
  };

  // mailto:/tel: links: copy just the address/number.
  const cleanHref = (href: string) => href.replace(/^mailto:/i, "").replace(/^tel:/i, "").split("?")[0];

  const copyAll = async () => {
    const value = (ref.current?.innerText ?? text ?? "").trim();
    if (await copyText(value)) {
      setCopiedAll(true);
      window.setTimeout(() => setCopiedAll(false), 1500);
    }
  };

  return (
    <>
      <div
        ref={ref}
        className={`vx-selectable ${className ?? ""}`}
        onTouchStart={(e) => {
          const a = anchorFrom(e.target);
          if (!a) return;
          longPressed.current = false;
          clear();
          timer.current = window.setTimeout(() => openSheet(a), LONG_PRESS_MS);
        }}
        onTouchMove={clear}
        onTouchEnd={clear}
        onTouchCancel={clear}
        onContextMenu={(e) => {
          const a = anchorFrom(e.target);
          if (!a) return;
          e.preventDefault();
          openSheet(a);
        }}
        onClick={(e) => {
          // The finger that opened the sheet must not also follow the link.
          if (longPressed.current && anchorFrom(e.target)) {
            e.preventDefault();
            e.stopPropagation();
          }
          longPressed.current = false;
        }}
      >
        {html ? (
          <div dangerouslySetInnerHTML={{ __html: html }} />
        ) : (
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink-900">
            <Linkified text={text ?? ""} />
          </p>
        )}
      </div>

      <div className="mt-2 flex justify-end">
        <button
          type="button"
          onClick={() => void copyAll()}
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-ink-500 hover:bg-ink-100 active:bg-ink-100"
        >
          {copiedAll ? <Check size={13} /> : <Copy size={13} />} {copiedAll ? "Copied" : "Copy text"}
        </button>
      </div>

      {target && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/40" onClick={() => setTarget(null)}>
          <div
            className="w-full rounded-t-2xl border-t border-ink-200 bg-white p-2 shadow-panel vx-safe-bottom"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="truncate px-3 pb-2 pt-2 text-xs text-ink-500 select-text">{cleanHref(target.href)}</p>
            <SheetButton icon={<ExternalLink size={18} />} label="Open link" onClick={() => { window.open(target.href, "_blank", "noopener,noreferrer"); setTarget(null); }} />
            <SheetButton icon={<Link2 size={18} />} label="Copy link address" onClick={() => void copy(cleanHref(target.href), "Link")} />
            {target.text && <SheetButton icon={<Type size={18} />} label="Copy link text" onClick={() => void copy(target.text, "Text")} />}
            <SheetButton label="Cancel" onClick={() => setTarget(null)} muted />
          </div>
        </div>
      )}

      {flash && (
        <div className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4">
          <span className="rounded-full bg-ink-950 px-4 py-2 text-sm text-white shadow-panel">{flash}</span>
        </div>
      )}
    </>
  );
}

function SheetButton({ icon, label, onClick, muted }: { icon?: React.ReactNode; label: string; onClick: () => void; muted?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm active:bg-ink-100 ${muted ? "justify-center text-ink-500" : "text-ink-900"}`}
    >
      {icon}
      {label}
    </button>
  );
}
