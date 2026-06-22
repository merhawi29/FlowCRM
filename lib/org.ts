import "server-only";

import { MembershipStatus } from "@prisma/client";
import { randomUUID } from "crypto";

import { prisma } from "@/lib/prisma";

function createOrganizationSlug(seed: string | null | undefined) {
  const base = (seed ?? "workspace")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);

  return `${base || "workspace"}-${randomUUID().slice(0, 8)}`;
}

export async function getPrimaryMembership(userId: string) {
  const membership = await prisma.membership.findFirst({
    where: {
      userId,
      status: MembershipStatus.ACTIVE,
      deletedAt: null,
      organization: { deletedAt: null },
    },
    orderBy: { joinedAt: "asc" },
    select: {
      organizationId: true,
      role: true,
      organization: {
        select: {
          id: true,
          name: true,
          slug: true,
        },
      },
    },
  });

  if (membership) return membership;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { name: true, email: true },
  });

  if (!user) return null;

  const organizationName = `${user.name ?? user.email ?? "FlowCRM"}'s workspace`;

  return prisma.$transaction(async (tx) => {
    const organization = await tx.organization.create({
      data: {
        name: organizationName,
        slug: createOrganizationSlug(user.name ?? user.email),
      },
      select: {
        id: true,
        name: true,
        slug: true,
      },
    });

    const createdMembership = await tx.membership.create({
      data: {
        userId,
        organizationId: organization.id,
        role: "OWNER",
      },
      select: {
        organizationId: true,
        role: true,
      },
    });

    return {
      ...createdMembership,
      organization,
    };
  });
}
