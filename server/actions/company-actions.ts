"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";

import { auth } from "@/lib/auth";
import { getPrimaryMembership } from "@/lib/org";
import { prisma } from "@/lib/prisma";
import { companySchema, type CompanyInput } from "@/lib/validations/company";

const PAGE_SIZE = 10;

export type CompanyActionResult =
  | { ok: true; message?: string; id?: string }
  | { ok: false; message: string; fieldErrors?: Record<string, string[]> };

export type GetCompaniesInput = {
  search?: string;
  industry?: string;
  sort?: "asc" | "desc";
  page?: number;
};

async function getOrganizationId() {
  const session = await auth();
  const userId = (session?.user as unknown as { id?: string } | undefined)?.id;

  if (!userId) {
    return { ok: false as const, message: "You must be signed in." };
  }

  const membership = await getPrimaryMembership(userId);

  if (!membership) {
    return { ok: false as const, message: "No organization workspace was found." };
  }

  return { ok: true as const, organizationId: membership.organizationId, userId };
}

function normalizeCompanyInput(input: CompanyInput) {
  return {
    name: input.name,
    industry: input.industry,
    website: input.website,
    email: input.email,
    phone: input.phone,
    address: input.address,
    country: input.country,
    size: input.size,
    description: input.description,
    status: input.status,
  };
}

export async function createCompany(
  input: unknown,
): Promise<CompanyActionResult> {
  const org = await getOrganizationId();
  if (!org.ok) return { ok: false, message: org.message };

  const parsed = companySchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Please fix the highlighted fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    const company = await prisma.company.create({
      data: {
        organizationId: org.organizationId,
        ownerId: org.userId,
        ...normalizeCompanyInput(parsed.data),
        activityLogs: {
          create: {
            organizationId: org.organizationId,
            actorId: org.userId,
            type: "SYSTEM",
            action: "Created company",
            subject: parsed.data.name,
            description: `${parsed.data.name} was added to the CRM.`,
          },
        },
      },
      select: { id: true },
    });

    revalidatePath("/app");
    revalidatePath("/app/dashboard/companies");
    return { ok: true, id: company.id, message: "Company created." };
  } catch (error) {
    console.error("[company-actions] createCompany failed", error);
    return { ok: false, message: "Company could not be created." };
  }
}

export async function updateCompany(
  id: string,
  input: unknown,
): Promise<CompanyActionResult> {
  const org = await getOrganizationId();
  if (!org.ok) return { ok: false, message: org.message };

  const parsed = companySchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Please fix the highlighted fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    const result = await prisma.company.updateMany({
      where: { id, organizationId: org.organizationId, deletedAt: null },
      data: normalizeCompanyInput(parsed.data),
    });

    if (result.count === 0) {
      return { ok: false, message: "Company was not found." };
    }

    await prisma.activityLog.create({
      data: {
        organizationId: org.organizationId,
        actorId: org.userId,
        companyId: id,
        type: "SYSTEM",
        action: "Updated company",
        subject: parsed.data.name,
        description: `${parsed.data.name} profile was updated.`,
      },
    });

    revalidatePath("/app");
    revalidatePath("/app/dashboard/companies");
    revalidatePath(`/app/dashboard/companies/${id}`);
    return { ok: true, id, message: "Company updated." };
  } catch (error) {
    console.error("[company-actions] updateCompany failed", error);
    return { ok: false, message: "Company could not be updated." };
  }
}

export async function deleteCompany(id: string): Promise<CompanyActionResult> {
  const org = await getOrganizationId();
  if (!org.ok) return { ok: false, message: org.message };

  try {
    const result = await prisma.company.updateMany({
      where: { id, organizationId: org.organizationId, deletedAt: null },
      data: { deletedAt: new Date(), status: "ARCHIVED" },
    });

    if (result.count === 0) {
      return { ok: false, message: "Company was not found." };
    }

    await prisma.activityLog.create({
      data: {
        organizationId: org.organizationId,
        actorId: org.userId,
        companyId: id,
        type: "SYSTEM",
        action: "Archived company",
        description: "Company was archived.",
      },
    });

    revalidatePath("/app");
    revalidatePath("/app/dashboard/companies");
    return { ok: true, id, message: "Company archived." };
  } catch (error) {
    console.error("[company-actions] deleteCompany failed", error);
    return { ok: false, message: "Company could not be archived." };
  }
}

export async function getCompanies(input: GetCompaniesInput = {}) {
  const org = await getOrganizationId();
  if (!org.ok) {
    return {
      ok: false as const,
      message: org.message,
      companies: [],
      industries: [],
      pagination: { page: 1, pageSize: PAGE_SIZE, total: 0, pageCount: 1 },
    };
  }

  const search = input.search?.trim();
  const industry = input.industry?.trim();
  const page = Math.max(1, input.page ?? 1);
  const sort = input.sort === "asc" ? "asc" : "desc";

  const where: Prisma.CompanyWhereInput = {
    organizationId: org.organizationId,
    deletedAt: null,
    ...(industry ? { industry } : {}),
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { industry: { contains: search, mode: "insensitive" } },
            { website: { contains: search, mode: "insensitive" } },
            { email: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [companies, total, industryRows] = await Promise.all([
    prisma.company.findMany({
      where,
      orderBy: { createdAt: sort },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        name: true,
        industry: true,
        website: true,
        email: true,
        phone: true,
        status: true,
        createdAt: true,
        _count: {
          select: {
            customers: true,
            deals: true,
          },
        },
      },
    }),
    prisma.company.count({ where }),
    prisma.company.findMany({
      where: {
        organizationId: org.organizationId,
        deletedAt: null,
        industry: { not: null },
      },
      distinct: ["industry"],
      orderBy: { industry: "asc" },
      select: { industry: true },
    }),
  ]);

  return {
    ok: true as const,
    companies,
    industries: industryRows
      .map((item) => item.industry)
      .filter((value): value is string => Boolean(value)),
    pagination: {
      page,
      pageSize: PAGE_SIZE,
      total,
      pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    },
  };
}

export async function getCompanyById(id: string) {
  const org = await getOrganizationId();
  if (!org.ok) return { ok: false as const, message: org.message, company: null };

  const company = await prisma.company.findFirst({
    where: { id, organizationId: org.organizationId, deletedAt: null },
    select: {
      id: true,
      name: true,
      industry: true,
      website: true,
      email: true,
      phone: true,
      address: true,
      country: true,
      size: true,
      description: true,
      status: true,
      createdAt: true,
      updatedAt: true,
      owner: { select: { name: true, email: true } },
      customers: {
        where: { deletedAt: null },
        orderBy: { createdAt: "desc" },
        take: 10,
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          phone: true,
          title: true,
        },
      },
      leads: {
        where: { deletedAt: null },
        orderBy: { createdAt: "desc" },
        take: 10,
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          phone: true,
          title: true,
          status: true,
        },
      },
      deals: {
        where: { deletedAt: null },
        orderBy: { createdAt: "desc" },
        take: 10,
        select: {
          id: true,
          title: true,
          value: true,
          currency: true,
          status: true,
        },
      },
      activityLogs: {
        where: { deletedAt: null },
        orderBy: { occurredAt: "desc" },
        take: 20,
        select: {
          id: true,
          action: true,
          subject: true,
          description: true,
          occurredAt: true,
          type: true,
        },
      },
      _count: {
        select: {
          customers: true,
          leads: true,
          deals: true,
          activityLogs: true,
        },
      },
    },
  });

  if (!company) {
    return { ok: false as const, message: "Company was not found.", company: null };
  }

  return { ok: true as const, company };
}
