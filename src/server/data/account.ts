import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "@/server/db/client";
import { baAccounts, baSessions, profiles, stories } from "@/server/db/schema";

// Permanent account deletion, done as "anonymize + deactivate" rather than a
// hard row delete: the profile row is kept (so comments, likes, followers and
// forum posts keep their referential integrity) but every personal field is
// wiped, the account is locked out of signing in, and the author's works are
// hidden. Chosen over Better Auth's own /delete-user (which is blocked in
// src/server/auth/config.ts) because that cascades real rows away and would
// break content readers still follow.
//
// Callers (which do their own permission checks first):
//   - src/lib/actions/account.ts   → the user deleting their own account
//   - src/lib/actions/admin.ts     → an admin deleting someone's account

// Shown everywhere the deleted author used to appear (comments, old follower
// lists). Uzbek with the proper ʻ (U+02BB), matching the rest of the UI.
export const DELETED_DISPLAY_NAME = "Oʻchirilgan foydalanuvchi";

export interface AnonymizeResult {
  oldAvatarUrl: string | null;
  oldUsername: string;
}

// Anonymizes and deactivates one account. Returns the old avatar url (so the
// caller can delete the file off disk) and old username (for cache
// revalidation), or null if there is no live account with that id (already
// deleted, or never existed) — callers treat null as "nothing to do".
export async function anonymizeAccount(userId: string): Promise<AnonymizeResult | null> {
  const db = getDb();
  return db.transaction(async (tx) => {
    // Lock the row and bail if it's already gone/deleted, so a double click
    // (or user + admin at the same moment) can't run the wipe twice.
    const [row] = await tx
      .select({ avatar_url: profiles.avatar_url, username: profiles.username })
      .from(profiles)
      .where(and(eq(profiles.id, userId), isNull(profiles.deleted_at)))
      .for("update")
      .limit(1);
    if (!row) return null;

    const now = new Date();
    // A throwaway, unique handle so the old @username is freed for reuse and
    // nothing links back to the person. username has a UNIQUE index; 32 hex
    // chars make a collision effectively impossible.
    const anonUsername = `deleted_${crypto.randomUUID().replace(/-/g, "")}`;

    await tx
      .update(profiles)
      .set({
        deleted_at: now,
        status: "blocked",
        display_name: DELETED_DISPLAY_NAME,
        username: anonUsername,
        email: null,
        email_verified: false,
        avatar_url: null,
        bio: null,
        instagram_handle: null,
        telegram_handle: null,
        telegram_id: null,
        is_verified: false,
        has_password: false,
        updated_at: now,
      })
      .where(eq(profiles.id, userId));

    // Hide the author's works (soft-delete, same as the author's own trash) —
    // off public view but kept in the database, not erased.
    await tx
      .update(stories)
      .set({ deleted_at: now, updated_at: now })
      .where(and(eq(stories.author_id, userId), isNull(stories.deleted_at)));

    // End every session (log out everywhere) and remove the credentials /
    // linked logins so the account can't be signed into again.
    await tx.delete(baSessions).where(eq(baSessions.user_id, userId));
    await tx.delete(baAccounts).where(eq(baAccounts.user_id, userId));

    return { oldAvatarUrl: row.avatar_url, oldUsername: row.username };
  });
}
