import { OrgRole, PlatformRole } from "@prisma/client";

export function hasPlatformRole(
  user: { platformRole: PlatformRole | null },
  allow: PlatformRole[],
) {
  return user.platformRole != null && allow.includes(user.platformRole);
}

export function hasOrgRole(
  membership: { role: OrgRole; status: "ACTIVE" | "INVITED" | "SUSPENDED" },
  allow: OrgRole[],
) {
  return membership.status === "ACTIVE" && allow.includes(membership.role);
}

