"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Copy, PenSquare, X } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { copyText } from "@/lib/clipboard";
import { extractEmail } from "@/lib/reply";

export interface SenderProfileData {
  name: string | null;
  avatarUrl: string | null;
  title: string | null;
  about: string | null;
  domain: string;
}

/**
 * The "who is this from" block at the top of a message: photo + name + address.
 * Tapping it opens a card with the person's photo, job title, about line and email.
 * People on this Vertex Mail installation get the full card; everyone else gets
 * initials and their address.
 */
export function SenderHeader({
  address,
  toLine,
  isYou,
  isDraft,
  profile,
}: {
  address: string;
  toLine: string;
  isYou: boolean;
  isDraft: boolean;
  profile: SenderProfileData | null;
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const email = extractEmail(address);
  const displayName = isYou ? "You" : profile?.name || address;

  async function copyEmail() {
    if (await copyText(email)) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    }
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="flex min-w-0 items-center gap-3 text-left" aria-label={`View ${displayName}'s profile`}>
        <Avatar src={profile?.avatarUrl} name={profile?.name || email} size={40} />
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold text-ink-900">
            {displayName}
            {isDraft && <span className="ml-2 text-xs font-normal text-ink-500">(draft)</span>}
          </span>
          <span className="block truncate text-xs text-ink-500">
            {!isYou && profile?.name ? `${email} · ` : ""}to {toLine}
          </span>
        </span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 md:items-center" onClick={() => setOpen(false)}>
          <div
            className="relative w-full max-w-md rounded-t-2xl border border-ink-200 bg-white p-5 shadow-panel vx-safe-bottom md:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="absolute right-3 top-3 rounded-full p-2 text-ink-500 hover:bg-ink-100">
              <X size={18} />
            </button>

            <div className="flex flex-col items-center text-center">
              <Avatar src={profile?.avatarUrl} name={profile?.name || email} size={96} />
              <p className="mt-3 text-lg font-semibold text-ink-900">{profile?.name || email}</p>
              {profile?.title && <p className="text-sm text-ink-600">{profile.title}</p>}
              {profile?.about && <p className="vx-selectable mt-3 text-sm text-ink-700">{profile.about}</p>}
            </div>

            <div className="mt-4 divide-y divide-ink-100 rounded-xl border border-ink-200">
              <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-xs text-ink-500">Email</p>
                  <p className="vx-selectable truncate text-sm text-ink-900">{email}</p>
                </div>
                <button type="button" onClick={() => void copyEmail()} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs text-ink-600 hover:bg-ink-100">
                  {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "Copied" : "Copy"}
                </button>
              </div>
              {profile && (
                <div className="px-3 py-2.5">
                  <p className="text-xs text-ink-500">Mailbox on</p>
                  <p className="text-sm text-ink-900">{profile.domain}</p>
                </div>
              )}
            </div>

            {!isYou && (
              <Link
                href={`/compose?to=${encodeURIComponent(email)}`}
                onClick={() => setOpen(false)}
                className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand-600 text-sm font-medium text-white hover:brightness-90"
              >
                <PenSquare size={16} /> Write email
              </Link>
            )}
          </div>
        </div>
      )}
    </>
  );
}
