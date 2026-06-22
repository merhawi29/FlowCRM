import { LeadStatus } from "@prisma/client";
import { Mail, Phone, UserPlus } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getPrimaryMembership } from "@/lib/org";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/session";

const statusLabels: Record<LeadStatus, string> = {
  NEW: "New",
  CONTACTED: "Contacted",
  QUALIFIED: "Qualified",
  UNQUALIFIED: "Unqualified",
  CONVERTED: "Converted",
  LOST: "Lost",
};

function statusVariant(status: LeadStatus) {
  if (status === "QUALIFIED" || status === "CONVERTED") return "success";
  if (status === "CONTACTED" || status === "NEW") return "warning";
  return "default";
}

export default async function LeadsPage() {
  const session = await requireAuth();
  const userId = (session.user as unknown as { id: string }).id;
  const membership = await getPrimaryMembership(userId);

  if (!membership) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Leads</h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            This account is not attached to an organization yet.
          </p>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>No workspace found</CardTitle>
            <CardDescription>
              Leads are scoped to an organization. New registrations now create a default
              workspace automatically.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  const [leads, countsByStatus] = await Promise.all([
    prisma.lead.findMany({
      where: { organizationId: membership.organizationId, deletedAt: null },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        phone: true,
        title: true,
        source: true,
        score: true,
        status: true,
        createdAt: true,
        company: { select: { name: true } },
        owner: { select: { name: true, email: true } },
      },
    }),
    prisma.lead.groupBy({
      by: ["status"],
      where: { organizationId: membership.organizationId, deletedAt: null },
      _count: { status: true },
    }),
  ]);

  const statusCounts = new Map(
    countsByStatus.map((item) => [item.status, item._count.status]),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Leads</h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {membership.organization.name} lead pipeline.
          </p>
        </div>
        <Badge variant="default" className="w-fit">
          {leads.length.toLocaleString()} shown
        </Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
        {Object.values(LeadStatus).map((status) => (
          <Card key={status}>
            <CardHeader className="space-y-0">
              <CardTitle className="text-sm font-medium">{statusLabels[status]}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-semibold">
                {(statusCounts.get(status) ?? 0).toLocaleString()}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Leads</CardTitle>
          <CardDescription>Latest 50 active leads in this workspace.</CardDescription>
        </CardHeader>
        <CardContent>
          {leads.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-zinc-300 p-10 text-center dark:border-zinc-800">
              <UserPlus className="h-8 w-8 text-zinc-500" />
              <p className="mt-3 text-sm font-medium">No leads yet</p>
              <p className="mt-1 max-w-md text-sm text-zinc-600 dark:text-zinc-400">
                Once leads are added to the database, they will appear here and feed the
                dashboard chart.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="border-b border-zinc-200 text-xs uppercase text-zinc-500 dark:border-zinc-800">
                  <tr>
                    <th className="px-3 py-3 font-medium">Lead</th>
                    <th className="px-3 py-3 font-medium">Company</th>
                    <th className="px-3 py-3 font-medium">Status</th>
                    <th className="px-3 py-3 font-medium">Score</th>
                    <th className="px-3 py-3 font-medium">Owner</th>
                    <th className="px-3 py-3 font-medium">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {leads.map((lead) => (
                    <tr key={lead.id}>
                      <td className="px-3 py-3">
                        <div className="font-medium">
                          {lead.firstName} {lead.lastName}
                        </div>
                        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-zinc-600 dark:text-zinc-400">
                          {lead.email ? (
                            <span className="inline-flex items-center gap-1">
                              <Mail className="h-3 w-3" />
                              {lead.email}
                            </span>
                          ) : null}
                          {lead.phone ? (
                            <span className="inline-flex items-center gap-1">
                              <Phone className="h-3 w-3" />
                              {lead.phone}
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <div>{lead.company?.name ?? "Unassigned"}</div>
                        <div className="text-xs text-zinc-500">
                          {lead.title ?? lead.source ?? "No title"}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <Badge variant={statusVariant(lead.status)}>
                          {statusLabels[lead.status]}
                        </Badge>
                      </td>
                      <td className="px-3 py-3">{lead.score}</td>
                      <td className="px-3 py-3">
                        {lead.owner?.name ?? lead.owner?.email ?? "Unassigned"}
                      </td>
                      <td className="px-3 py-3">
                        {lead.createdAt.toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
