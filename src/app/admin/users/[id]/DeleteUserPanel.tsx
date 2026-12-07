"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/lib/i18n/LocaleProvider";
import { deleteUserAccountAdmin } from "@/lib/actions/admin";
import { ROUTES } from "@/lib/constants";
import { Button } from "@/components/ui/Button";

// Admin-only "delete this account" panel on /admin/users/[id]. The page only
// renders it for a non-staff target; the server action re-checks (admin only,
// never an admin/moderator, never yourself). The account is anonymized and its
// works hidden — same as the user's own self-delete. Asks once to confirm.
export function DeleteUserPanel({ userId, displayName }: { userId: string; displayName: string }) {
  const { t } = useLocale();
  const router = useRouter();
  const [error, setError] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <div className="mb-6 rounded-[16px] border border-danger/40 bg-danger/5 p-4.5 sm:p-6">
      <h3 className="mb-1 text-[15px] font-extrabold text-danger">{t.admin.deleteUser}</h3>
      <p className="mb-3.5 max-w-180 text-[13px] leading-relaxed text-ink-soft">{t.admin.deleteUserHint}</p>
      <Button
        type="button"
        variant="danger"
        size="sm"
        disabled={pending}
        onClick={() => {
          if (!window.confirm(t.admin.deleteUserConfirm.replace("{name}", displayName))) return;
          setError(false);
          startTransition(async () => {
            if (await deleteUserAccountAdmin(userId)) {
              router.push(`${ROUTES.admin}/users`);
              router.refresh();
            } else {
              setError(true);
            }
          });
        }}
      >
        {pending ? t.common.loading : t.admin.deleteUser}
      </Button>
      {error && <p className="mt-2 text-[12.5px] text-danger">{t.admin.actionRefused}</p>}
    </div>
  );
}
