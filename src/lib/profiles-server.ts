import { createAdminClient } from "@/lib/supabase/admin";
import { extractEmail } from "@/lib/reply";
import { avatarPublicUrl } from "@/lib/profile";

export interface SenderProfile {
  address: string;
  name: string | null;
  avatarUrl: string | null;
  title: string | null;
  about: string | null;
  domain: string;
}

/** Map key used everywhere: bare address, lowercased. */
export function profileKey(address: string | null | undefined): string {
  return extractEmail(address ?? "").toLowerCase();
}

/**
 * Looks up Vertex Mail profiles for the given addresses (anyone with a mailbox on
 * this installation). Uses the service-role client because RLS only lets a user
 * read their own mailbox row — so ONLY pass addresses taken from the caller's own
 * threads, and only the public profile fields (name, photo, title, about) leave here.
 *
 * Never throws: if the profiles migration hasn't been run yet, mail still works,
 * you just get no photos.
 */
export async function getProfilesByAddress(addresses: (string | null | undefined)[]): Promise<Record<string, SenderProfile>> {
  const out: Record<string, SenderProfile> = {};
  try {
    const clean = [...new Set(addresses.map(profileKey).filter((a) => a.includes("@")))];
    if (clean.length === 0) return out;

    const localsByDomain = new Map<string, string[]>();
    for (const a of clean) {
      const at = a.lastIndexOf("@");
      const domain = a.slice(at + 1);
      const list = localsByDomain.get(domain) ?? [];
      list.push(a.slice(0, at));
      localsByDomain.set(domain, list);
    }

    const admin = createAdminClient();
    const { data: domains } = await admin.from("domains").select("id, domain_name").in("domain_name", [...localsByDomain.keys()]);
    for (const d of domains ?? []) {
      const locals = localsByDomain.get(d.domain_name.toLowerCase()) ?? localsByDomain.get(d.domain_name) ?? [];
      if (locals.length === 0) continue;
      const { data: boxes } = await admin
        .from("mailboxes")
        .select("local_part, display_name, avatar_path, job_title, about")
        .eq("domain_id", d.id)
        .eq("status", "active")
        .in("local_part", locals);
      for (const b of boxes ?? []) {
        const address = `${b.local_part}@${d.domain_name}`.toLowerCase();
        out[address] = {
          address,
          name: b.display_name ?? null,
          avatarUrl: avatarPublicUrl(b.avatar_path),
          title: b.job_title ?? null,
          about: b.about ?? null,
          domain: d.domain_name,
        };
      }
    }
  } catch {
    /* best effort */
  }
  return out;
}
