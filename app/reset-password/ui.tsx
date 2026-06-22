"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

import { resetPasswordAction } from "@/server/actions/auth";

export function ResetPasswordForm(props: { userId: string; token: string }) {
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const hasToken = useMemo(() => Boolean(props.userId && props.token), [props]);

  if (!hasToken) {
    return (
      <div className="space-y-3 text-sm text-zinc-700 dark:text-zinc-300">
        <p>Missing reset token. Please request a new password reset link.</p>
        <Link
          href="/forgot-password"
          className="inline-flex font-medium hover:underline"
        >
          Go to forgot password
        </Link>
      </div>
    );
  }

  return (
    <form
      className="space-y-4"
      action={async (formData) => {
        setError(null);
        setSuccess(false);
        const res = await resetPasswordAction({
          userId: props.userId,
          token: props.token,
          newPassword: String(formData.get("newPassword") ?? ""),
        });
        if (!res.ok) setError(res.message ?? "Reset failed.");
        else setSuccess(true);
      }}
    >
      <div className="space-y-1">
        <label className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
          New password
        </label>
        <input
          name="newPassword"
          type="password"
          minLength={8}
          required
          className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:ring-2 focus:ring-zinc-900/10 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:ring-zinc-100/10"
        />
      </div>

      {error ? (
        <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
      ) : null}
      {success ? (
        <p className="text-sm text-green-700 dark:text-green-300">
          Password updated.{" "}
          <Link href="/login" className="font-medium hover:underline">
            Sign in
          </Link>
          .
        </p>
      ) : null}

      <button
        type="submit"
        className="inline-flex w-full items-center justify-center rounded-lg bg-zinc-900 px-3 py-2 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
      >
        Update password
      </button>
    </form>
  );
}

