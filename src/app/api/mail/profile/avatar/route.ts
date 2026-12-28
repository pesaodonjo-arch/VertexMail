import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { AVATAR_BUCKET, MAX_AVATAR_BYTES, avatarPublicUrl } from "@/lib/profile";

// POST   /api/mail/profile/avatar   (multipart form, field "file")  -> set/replace my photo
// DELETE /api/mail/profile/avatar                                   -> remove my photo
//
// The browser already shrinks the photo to a small square (see ProfileCard), but
// this route doesn't trust that: it re-checks size and the real file type.

function sniff(bytes: Uint8Array): { ext: string; contentType: string } | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { ext: "jpg", contentType: "image/jpeg" };
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return { ext: "png", contentType: "image/png" };
  const riff = String.fromCharCode(...bytes.slice(0, 4));
  const webp = String.fromCharCode(...bytes.slice(8, 12));
  if (riff === "RIFF" && webp === "WEBP") return { ext: "webp", contentType: "image/webp" };
  return null;
}

async function myMailbox() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: NextResponse.json({ error: "unauthorized" }, { status: 401 }) };
  const { data: mailbox } = await supabase.from("mailboxes").select("id, status").eq("auth_user_id", user.id).single();
  if (!mailbox || mailbox.status !== "active") return { error: NextResponse.json({ error: "mailbox_inactive" }, { status: 403 }) };
  return { mailbox };
}

async function currentPath(admin: ReturnType<typeof createAdminClient>, mailboxId: string): Promise<string | null> {
  const { data } = await admin.from("mailboxes").select("avatar_path").eq("id", mailboxId).maybeSingle();
  return (data?.avatar_path as string | null) ?? null;
}

export async function POST(req: NextRequest) {
  const me = await myMailbox();
  if (me.error) return me.error;

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "no_file", message: "Choose an image first." }, { status: 400 });
  if (file.size > MAX_AVATAR_BYTES) return NextResponse.json({ error: "too_large", message: "That image is too large (max 1 MB)." }, { status: 413 });

  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniff(bytes);
  if (!kind) return NextResponse.json({ error: "bad_type", message: "Use a JPG, PNG or WebP image." }, { status: 400 });

  const admin = createAdminClient();
  const oldPath = await currentPath(admin, me.mailbox!.id);

  // New file name on every upload so phones/email apps never show a stale cached photo.
  const path = `${me.mailbox!.id}/${Date.now()}.${kind.ext}`;
  const { error: upErr } = await admin.storage.from(AVATAR_BUCKET).upload(path, bytes, {
    contentType: kind.contentType,
    cacheControl: "31536000",
    upsert: false,
  });
  if (upErr) {
    return NextResponse.json({ error: "upload_failed", message: "Couldn't upload the photo. Make sure the profile database update (migration 008) has been run." }, { status: 500 });
  }

  const { error: dbErr } = await admin.from("mailboxes").update({ avatar_path: path }).eq("id", me.mailbox!.id);
  if (dbErr) {
    await admin.storage.from(AVATAR_BUCKET).remove([path]);
    return NextResponse.json({ error: "update_failed", message: "Couldn't save the photo." }, { status: 500 });
  }

  if (oldPath) await admin.storage.from(AVATAR_BUCKET).remove([oldPath]);
  return NextResponse.json({ status: "saved", avatarUrl: avatarPublicUrl(path) });
}

export async function DELETE() {
  const me = await myMailbox();
  if (me.error) return me.error;

  const admin = createAdminClient();
  const oldPath = await currentPath(admin, me.mailbox!.id);
  await admin.from("mailboxes").update({ avatar_path: null }).eq("id", me.mailbox!.id);
  if (oldPath) await admin.storage.from(AVATAR_BUCKET).remove([oldPath]);
  return NextResponse.json({ status: "removed" });
}
