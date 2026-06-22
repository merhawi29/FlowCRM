"use client";

import { useState } from "react";

import { forgotPasswordAction } from "@/server/actions/auth";

export function ForgotPasswordForm() {
  const [sent, setSent] = useState(false);

  return (
    <form
      className="space-y-4"
      action={async (formData) => {
        setSent(false);
        await forgotPasswordAction({
          email: String(formData.get("email") ?? ""),
        });
        setSent(true);
      }}
    >
      <div className="space-y-1">
        <label className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
          Email
        </label>
        <input
          name="email"
          type="email"
          required
          className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:ring-2 focus:ring-zinc-900/10 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:ring-zinc-100/10"
        />
      </div>

      {sent ? (
        <p className="text-sm text-zinc-700 dark:text-zinc-300">
          If that email exists, a reset link was sent.
        </p>
      ) : null}

      <button
        type="submit"
        className="inline-flex w-full items-center justify-center rounded-lg bg-zinc-900 px-3 py-2 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
      >
        Send reset link
      </button>
    </form>
  );
}

