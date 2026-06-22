import "server-only";
import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasOrgRole, hasPlatformRole } from "@/lib/rbac";
import { OrgRole, PlatformRole } from "@prisma/client";

export async function requireAuth() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  return session;
}

export async function requirePlatform(allow: PlatformRole[]) {
  const session = await requireAuth();
  const userId = (session.user as unknown as { id: string }).id;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, platformRole: true },
  });

  if (!user || !hasPlatformRole({ platformRole: user.platformRole ?? null }, allow)) {
    redirect("/app");
  }

  return { session, user };
}

export async function requireOrg(allow: OrgRole[] = []) {
  const session = await requireAuth();
  const userId = (session.user as unknown as { id: string }).id;
  const activeOrgId = (session as unknown as { activeOrganizationId?: string })
    .activeOrganizationId;
  if (!activeOrgId) redirect("/app");

  const membership = await prisma.membership.findFirst({
    where: { userId, organizationId: activeOrgId, deletedAt: null },
    select: { role: true, status: true, organizationId: true },
  });
  if (!membership) redirect("/app");
  if (allow.length > 0 && !hasOrgRole(membership, allow)) redirect("/app");

  return { session, membership, organizationId: membership.organizationId };
}

