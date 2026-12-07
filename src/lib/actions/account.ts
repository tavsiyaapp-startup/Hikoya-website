"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { getAuth } from "@/server/auth/config";
import { getDb } from "@/server/db/client";
import { profiles } from "@/server/db/schema";
import { anonymizeAccount } from "@/server/data/account";
import { deleteUpload } from "@/server/storage/local";
import { ROUTES } from "@/lib/constants";

// The user deleting their own account (the "danger zone" of the profile edit
// form). Permanent and irreversible: the account is anonymized and its works
// are hidden (src/server/data/account.ts). The admin-side version lives in
// src/lib/actions/admin.ts (deleteUserAccountAdmin).

export type DeleteAccountResult =
  | { ok: true }
  // "confirm": the typed @username didn't match. "staff": admins/moderators
  // can't self-delete here (it could leave the site without an admin) — they
  // go through another admin.
  | { ok: false; error: "unauthorized" | "confirm" | "staff" | "failed" };

export async function deleteMyAccount(formData: FormData): Promise<DeleteAccountResult> {
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session) return { ok: false, error: "unauthorized" };
  const userId = session.user.id;

  const db = getDb();
  const [me] = await db
    .select({ username: profiles.username, role: profiles.role })
    .from(profiles)
    .where(eq(profiles.id, userId))
    .limit(1);
  if (!me) return { ok: false, error: "unauthorized" };
  if (me.role === "admin" || me.role === "moderator") return { ok: false, error: "staff" };

  // Re-confirm by typing the exact @username — works for every account type
  // (email and Telegram-only), and guards against an accidental click on a
  // left-open session.
  const confirm = String(formData.get("confirm") ?? "").trim().replace(/^@/, "");
  if (!confirm || confirm.toLowerCase() !== me.username.toLowerCase()) {
    return { ok: false, error: "confirm" };
  }

  try {
    const result = await anonymizeAccount(userId);
    if (!result) return { ok: false, error: "unauthorized" };
    // Best-effort file cleanup — a left-behind avatar must never fail the
    // deletion itself.
    if (result.oldAvatarUrl) await deleteUpload(result.oldAvatarUrl).catch(() => {});
    revalidatePath(ROUTES.author(result.oldUsername));
    revalidatePath(ROUTES.home);
    return { ok: true };
  } catch (err) {
    console.error("[account] deleteMyAccount failed", err);
    return { ok: false, error: "failed" };
  }
}
