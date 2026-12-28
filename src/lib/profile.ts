// Pure helpers for mailbox profiles (no I/O) — safe to import from client and server code.

export const AVATAR_BUCKET = "avatars";
export const MAX_AVATAR_BYTES = 1024 * 1024; // 1 MB (the browser shrinks photos to ~50 KB first)
export const MAX_TITLE_LENGTH = 80;
export const MAX_ABOUT_LENGTH = 300;

/** Public link to a stored avatar, or null when the mailbox has none. */
export function avatarPublicUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base) return null;
  return `${base.replace(/\/$/, "")}/storage/v1/object/public/${AVATAR_BUCKET}/${path}`;
}

export type CleanResult = { ok: boolean; value: string | null; message: string };

/** Trim, flatten control characters/newlines, enforce a max length. Empty = clear the field. */
export function cleanProfileText(input: unknown, max: number, label: string): CleanResult {
  if (input === null || input === undefined) return { ok: true, value: null, message: "" };
  if (typeof input !== "string") return { ok: false, value: null, message: `${label} must be text.` };
  const value = input.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim();
  if (value === "") return { ok: true, value: null, message: "" };
  if (value.length > max) return { ok: false, value: null, message: `${label} can be at most ${max} characters.` };
  return { ok: true, value, message: "" };
}

/** "Fred Mark" -> "FM", "fred@x.com" -> "F" */
export function initialsOf(nameOrAddress: string): string {
  const base = nameOrAddress.split("@")[0].replace(/[^\p{L}\p{N}\s._-]/gu, "").trim();
  const parts = base.split(/[\s._-]+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

/** Stable colour per person for the initials fallback. */
export function colorFor(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) % 360;
  return `hsl(${h} 50% 42%)`;
}

export function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

const URL_RE = /(https?:\/\/[^\s<>()]+[^\s<>().,;:!?'")\]])/g;

/** Plain text -> simple HTML (keeps line breaks, makes links clickable). */
export function textToHtml(text: string): string {
  const body = text
    .split(URL_RE)
    .map((part, i) => (i % 2 === 1 ? `<a href="${escapeHtml(part)}">${escapeHtml(part)}</a>` : escapeHtml(part)))
    .join("");
  return `<div style="white-space:pre-wrap;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:#111827">${body}</div>`;
}

/** The small "who sent this" card appended to outgoing emails (inline styles only — email clients ignore CSS files). */
export function buildSenderCardHtml(p: { name: string | null; title: string | null; address: string; avatarUrl: string }): string {
  const lines: string[] = [];
  if (p.name) lines.push(`<div style="font-weight:bold;font-size:14px;color:#111827">${escapeHtml(p.name)}</div>`);
  if (p.title) lines.push(`<div style="font-size:12px;color:#4b5563">${escapeHtml(p.title)}</div>`);
  lines.push(
    `<div style="font-size:12px"><a href="mailto:${escapeHtml(p.address)}" style="color:#2952e3;text-decoration:none">${escapeHtml(p.address)}</a></div>`
  );
  return (
    `<div style="margin-top:24px;padding-top:12px;border-top:1px solid #e5e7eb;font-family:Arial,Helvetica,sans-serif">` +
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>` +
    `<td style="padding-right:12px;vertical-align:middle"><img src="${escapeHtml(p.avatarUrl)}" width="56" height="56" alt="" style="display:block;width:56px;height:56px;border-radius:50%;object-fit:cover"></td>` +
    `<td style="vertical-align:middle">${lines.join("")}</td>` +
    `</tr></table></div>`
  );
}
