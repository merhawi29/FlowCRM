import { requireAuth } from "@/lib/session";
import { AppShell } from "@/components/dashboard/app-shell";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireAuth();

  return <AppShell userEmail={session.user?.email}>{children}</AppShell>;
}

