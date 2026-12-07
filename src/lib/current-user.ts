import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { getAuth } from "@/server/auth/config";
import { getDb } from "@/server/db/client";
import { profiles } from "@/server/db/schema";
import type { Profile } from "@/types/database";

const LAST_SEEN_EVERY_MS = 60_000;

export interface CurrentUser {
  id: string;
  email: string | null;
  profile: Profile | null;
}

// Guests are the default, working state of this app — every caller must
// tolerate `null`.
//
// Every layout AND every page under it calls this (layout needs it for the
// header/sidebar, the page needs it again for its own gating/data). Without
// `cache()`, that's 2 full round-trips (session + a profiles select)
// duplicated on every single navigation. `cache()` memoizes it per request
// so layout + page + anything else that calls it share one result.
//
// Reads a Better Auth session now, not Supabase — this is the single choke
// point every caller (24+ files) goes through, so moving identity here
// moves it everywhere at once. Needs the public login forms
// (src/components/auth/AuthButtons.tsx etc.) to actually issue a Better
// Auth session for this to resolve to anyone; both moved together.
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  try {
    const session = await getAuth().api.getSession({ headers: await headers() });
    if (!session) return null;

    const db = getDb();
    const [row] = await db.select().from(profiles).where(eq(profiles.id, session.user.id)).limit(1);
    if (!row) return { id: session.user.id, email: session.user.email ?? null, profile: null };

    // A deleted/anonymized account must never resolve to a signed-in user, even
    // if a stale session cookie is still presented (the session row is removed
    // on deletion, so this is the authoritative backstop).
    if (row.deleted_at) return null;

    const profile: Profile = {
      ...row,
      onboarded_at: row.onboarded_at ? row.onboarded_at.toISOString() : null,
      created_at: row.created_at.toISOString(),
      last_seen_at: row.last_seen_at ? row.last_seen_at.toISOString() : null,
      username_changed_at: row.username_changed_at ? row.username_changed_at.toISOString() : null,
      // Always null here — the guard above returns early for a deleted account.
      deleted_at: null,
    };

    // "Last seen" for the admin users list — written at most once a minute
    // per user, and never awaited: a page must not wait on (or fail
    // because of) this bookkeeping write.
    if (!row.last_seen_at || Date.now() - row.last_seen_at.getTime() > LAST_SEEN_EVERY_MS) {
      db.update(profiles)
        .set({ last_seen_at: new Date() })
        .where(eq(profiles.id, row.id))
        .catch((err) => console.error("[current-user] last_seen_at update failed", err));
    }

    return { id: session.user.id, email: session.user.email ?? null, profile };
  } catch (err) {
    // Logged: a database error here otherwise looks exactly like "signed out".
    console.error("getCurrentUser failed:", err);
    return null;
  }
});
