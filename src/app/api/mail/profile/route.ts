import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { MAX_ABOUT_LENGTH, MAX_TITLE_LENGTH, cleanProfileText } from "@/lib/profile";

// PATCH /api/mail/profile  { jobTitle?, about?, shareInEmails? }
//
// A mailbox owner edits their own public profile. The mailbox is always the
// caller's own (resolved from the session) — there's no id in the request to tamper with.
// The service-role client is used only so we can restrict WHICH columns change
// (mailboxes_update RLS would otherwise allow any column on the owner's own row).
export async function PATCH(req: NextRequest) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { data: mailbox } = await supabase.from("mailboxes").select("id, status").eq("auth_user_id", user.id).single();
  if (!mailbox || mailbox.status !== "active") return NextResponse.json({ error: "mailbox_inactive" }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const update: Record<string, unknown> = {};

  if ("jobTitle" in body) {
    const r = cleanProfileText(body.jobTitle, MAX_TITLE_LENGTH, "Job title");
    if (!r.ok) return NextResponse.json({ error: "invalid", message: r.message }, { status: 400 });
    update.job_title = r.value;
  }
  if ("about" in body) {
    const r = cleanProfileText(body.about, MAX_ABOUT_LENGTH, "About");
    if (!r.ok) return NextResponse.json({ error: "invalid", message: r.message }, { status: 400 });
    update.about = r.value;
  }
  if ("shareInEmails" in body) {
    update.share_profile_in_emails = body.shareInEmails === true;
  }
  if (Object.keys(update).length === 0) return NextResponse.json({ status: "nothing_to_update" });

  const { error } = await createAdminClient().from("mailboxes").update(update).eq("id", mailbox.id);
  if (error) {
    return NextResponse.json(
      { error: "update_failed", message: "Couldn't save your profile. Make sure the profile database update (migration 008) has been run." },
      { status: 500 }
    );
  }
  return NextResponse.json({ status: "saved" });
}
