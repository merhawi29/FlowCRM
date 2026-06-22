import Link from "next/link";
import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import { ResetPasswordForm } from "@/app/reset-password/ui";

type Props = {
  searchParams: Promise<{ uid?: string; token?: string }>;
};

export default async function ResetPasswordPage({ searchParams }: Props) {
  const session = await auth();
  if (session?.user) redirect("/app");

  const sp = await searchParams;
  const uid = sp.uid ?? "";
  const token = sp.token ?? "";

  return (
    <div className="flex flex-1 items-center justify-center bg-zinc-50 px-4 py-12 dark:bg-black">
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
        <div className="mb-6">
          <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">
            Choose a new password
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Set a new password for your account.
          </p>
          <p className="mt-2 text-sm">
            <Link href="/login" className="font-medium hover:underline">
              Back to sign in
            </Link>
          </p>
        </div>

        <ResetPasswordForm userId={uid} token={token} />
      </div>
    </div>
  );
}

