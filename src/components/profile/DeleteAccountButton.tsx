"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/lib/i18n/LocaleProvider";
import { authClient } from "@/lib/auth-client";
import { deleteMyAccount } from "@/lib/actions/account";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

// The "danger zone" of the profile edit form: permanent, irreversible account
// deletion. To avoid an accidental click, it stays collapsed until opened, then
// asks the user to re-type their own @username before the delete is allowed.
// On success the (now dead) session is cleared and the browser is sent home.
export function DeleteAccountButton({ username }: { username: string }) {
  const { t } = useLocale();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit() {
    setError(null);
    startTransition(async () => {
      const formData = new FormData();
      formData.set("confirm", confirm);
      const result = await deleteMyAccount(formData);
      if (result.ok) {
        // The session rows are already gone server-side; clear the cookie too,
        // then go home as a guest (refresh re-runs the server as signed-out).
        await authClient.signOut().catch(() => {});
        router.push("/");
        router.refresh();
        return;
      }
      const map: Record<string, string> = {
        confirm: t.profile.deleteConfirmMismatch,
        staff: t.profile.deleteStaff,
      };
      setError(map[result.error] ?? t.common.error);
    });
  }

  if (!open) {
    return (
      <div>
        <div className="mb-1 text-[13px] font-bold text-danger">{t.profile.deleteAccount}</div>
        <p className="mb-3 text-[12px] leading-relaxed text-muted-2">{t.profile.deleteAccountHint}</p>
        <Button type="button" variant="danger" size="sm" onClick={() => setOpen(true)}>
          {t.profile.deleteAccount}
        </Button>
      </div>
    );
  }

  return (
    <div className="rounded-[12px] border border-danger/40 bg-danger/5 p-4">
      <div className="mb-1 text-[13px] font-bold text-danger">{t.profile.deleteAccount}</div>
      <p className="mb-3 text-[12.5px] leading-relaxed text-ink-soft">{t.profile.deleteAccountWarn}</p>
      <label className="mb-1.5 block text-[12.5px] font-bold">
        {t.profile.deleteConfirmLabel.replace("{username}", username)}
      </label>
      <Input
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
        placeholder={`@${username}`}
        autoComplete="off"
        className="mb-3"
      />
      {error && <p className="mb-2 text-[12.5px] text-danger">{error}</p>}
      <div className="flex flex-wrap gap-2.5">
        <Button
          type="button"
          variant="danger"
          size="sm"
          disabled={pending || confirm.trim().replace(/^@/, "").toLowerCase() !== username.toLowerCase()}
          onClick={submit}
        >
          {pending ? t.common.loading : t.profile.deleteAccountConfirmButton}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={pending}
          onClick={() => {
            setOpen(false);
            setConfirm("");
            setError(null);
          }}
        >
          {t.common.cancel}
        </Button>
      </div>
    </div>
  );
}
