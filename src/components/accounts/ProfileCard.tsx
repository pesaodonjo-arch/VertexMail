"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Trash2 } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { MAX_ABOUT_LENGTH, MAX_TITLE_LENGTH } from "@/lib/profile";

/** Centre-crops the picked image to a square and shrinks it (so even big phone photos upload instantly). */
async function resizeToSquare(file: File, size = 384): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("That image type isn't supported. Try a JPG or PNG."));
      img.src = url;
    });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const sx = (img.naturalWidth - side) / 2;
    const sy = (img.naturalHeight - side) / 2;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#ffffff"; // transparent PNGs get a white background (JPEG has no alpha)
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't process that image."))), "image/jpeg", 0.88)
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

interface Props {
  name: string;
  address: string;
  avatarUrl: string | null;
  jobTitle: string | null;
  about: string | null;
  shareInEmails: boolean;
}

export function ProfileCard(props: Props) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [avatarUrl, setAvatarUrl] = useState(props.avatarUrl);
  const [jobTitle, setJobTitle] = useState(props.jobTitle ?? "");
  const [about, setAbout] = useState(props.about ?? "");
  const [share, setShare] = useState(props.shareInEmails);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // lets the same file be picked again later
    if (!file) return;
    setMessage(null);
    setUploading(true);
    try {
      const blob = await resizeToSquare(file);
      const form = new FormData();
      form.append("file", blob, "avatar.jpg");
      const res = await fetch("/api/mail/profile/avatar", { method: "POST", body: form });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message ?? "Couldn't upload the photo.");
      setAvatarUrl(data.avatarUrl);
      setMessage({ kind: "ok", text: "Photo updated." });
      router.refresh();
    } catch (err) {
      setMessage({ kind: "error", text: (err as Error).message });
    } finally {
      setUploading(false);
    }
  }

  async function removePhoto() {
    setMessage(null);
    setUploading(true);
    const res = await fetch("/api/mail/profile/avatar", { method: "DELETE" });
    setUploading(false);
    if (!res.ok) return setMessage({ kind: "error", text: "Couldn't remove the photo." });
    setAvatarUrl(null);
    setMessage({ kind: "ok", text: "Photo removed." });
    router.refresh();
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    setSaving(true);
    const res = await fetch("/api/mail/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobTitle, about, shareInEmails: share }),
    });
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) return setMessage({ kind: "error", text: data.message ?? "Couldn't save your profile." });
    setMessage({ kind: "ok", text: "Profile saved." });
    router.refresh();
  }

  return (
    <div className="rounded-xl border border-ink-200 bg-white p-4 shadow-panel">
      <p className="text-xs font-medium uppercase tracking-wide text-ink-500">Your profile</p>

      <div className="mt-3 flex items-center gap-4">
        <Avatar src={avatarUrl} name={props.name || props.address} size={80} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-base font-semibold text-ink-900">{props.name || props.address}</p>
          <p className="truncate text-sm text-ink-500">{props.address}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="secondary" disabled={uploading} onClick={() => fileRef.current?.click()}>
              <Camera size={15} /> {uploading ? "Working…" : avatarUrl ? "Change photo" : "Add photo"}
            </Button>
            {avatarUrl && (
              <Button type="button" size="sm" variant="ghost" disabled={uploading} onClick={() => void removePhoto()}>
                <Trash2 size={15} /> Remove
              </Button>
            )}
          </div>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onPick} />
        </div>
      </div>

      <form onSubmit={save} className="mt-4 space-y-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-ink-600" htmlFor="vx-title">Job title</label>
          <Input id="vx-title" value={jobTitle} maxLength={MAX_TITLE_LENGTH} placeholder="e.g. Customer Support Lead" onChange={(e) => setJobTitle(e.target.value)} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-ink-600" htmlFor="vx-about">About</label>
          <textarea
            id="vx-about"
            value={about}
            maxLength={MAX_ABOUT_LENGTH}
            rows={3}
            placeholder="A short line people see when they tap your name"
            onChange={(e) => setAbout(e.target.value)}
            className="w-full rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm text-ink-900 placeholder:text-ink-500 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
          <p className="mt-1 text-right text-xs text-ink-400">{about.length}/{MAX_ABOUT_LENGTH}</p>
        </div>

        <label className="flex items-start gap-3 text-sm text-ink-700">
          <input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-ink-300" />
          <span>
            Add my photo, name and job title at the bottom of emails I send
            <span className="block text-xs text-ink-500">Only used when you have a photo set. Other email apps need a public link to show it, so anyone who has your email can see your photo.</span>
          </span>
        </label>

        <div className="flex items-center gap-3">
          <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save profile"}</Button>
          {message && <p className={message.kind === "ok" ? "text-sm text-accent-teal" : "text-sm text-accent-rose"}>{message.text}</p>}
        </div>
      </form>
    </div>
  );
}
