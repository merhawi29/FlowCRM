import { notFound } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getCompanyById } from "@/server/actions/company-actions";

type CompanyDetailsPageProps = {
  params: Promise<{ id: string }>;
};

function formatMoney(value: unknown, currency: string) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(Number(value));
}

function statusVariant(status: string) {
  if (status === "ACTIVE" || status === "WON" || status === "CONVERTED") return "success";
  if (status === "PROSPECT" || status === "OPEN" || status === "NEW") return "warning";
  return "default";
}

export default async function CompanyDetailsPage({
  params,
}: CompanyDetailsPageProps) {
  const { id } = await params;
  const result = await getCompanyById(id);

  if (!result.ok || !result.company) notFound();

  const company = result.company;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">{company.name}</h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {company.industry ?? "No industry"} · Created{" "}
            {company.createdAt.toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </p>
        </div>
        <Badge variant={statusVariant(company.status)}>{company.status.toLowerCase()}</Badge>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="space-y-0">
            <CardTitle className="text-sm font-medium">Contacts</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">{company._count.customers}</CardContent>
        </Card>
        <Card>
          <CardHeader className="space-y-0">
            <CardTitle className="text-sm font-medium">Leads</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">{company._count.leads}</CardContent>
        </Card>
        <Card>
          <CardHeader className="space-y-0">
            <CardTitle className="text-sm font-medium">Deals</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">{company._count.deals}</CardContent>
        </Card>
        <Card>
          <CardHeader className="space-y-0">
            <CardTitle className="text-sm font-medium">Activities</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">
            {company._count.activityLogs}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Company Profile</CardTitle>
          <CardDescription>Basic account information and ownership.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 text-sm md:grid-cols-2">
          <div>
            <p className="text-zinc-500">Website</p>
            <p className="font-medium">{company.website ?? "Not set"}</p>
          </div>
          <div>
            <p className="text-zinc-500">Email</p>
            <p className="font-medium">{company.email ?? "Not set"}</p>
          </div>
          <div>
            <p className="text-zinc-500">Phone</p>
            <p className="font-medium">{company.phone ?? "Not set"}</p>
          </div>
          <div>
            <p className="text-zinc-500">Company Size</p>
            <p className="font-medium">{company.size ?? "Not set"}</p>
          </div>
          <div>
            <p className="text-zinc-500">Address</p>
            <p className="font-medium">{company.address ?? "Not set"}</p>
          </div>
          <div>
            <p className="text-zinc-500">Country</p>
            <p className="font-medium">{company.country ?? "Not set"}</p>
          </div>
          <div>
            <p className="text-zinc-500">Owner</p>
            <p className="font-medium">
              {company.owner?.name ?? company.owner?.email ?? "Unassigned"}
            </p>
          </div>
          <div>
            <p className="text-zinc-500">Updated</p>
            <p className="font-medium">
              {company.updatedAt.toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </p>
          </div>
          <div className="md:col-span-2">
            <p className="text-zinc-500">Description</p>
            <p className="font-medium">{company.description ?? "No description recorded."}</p>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Contacts</CardTitle>
            <CardDescription>Customers connected to this company.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {company.customers.length === 0 ? (
              <p className="text-sm text-zinc-600 dark:text-zinc-400">No contacts yet.</p>
            ) : (
              company.customers.map((contact) => (
                <div
                  key={contact.id}
                  className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800"
                >
                  <p className="font-medium">
                    {contact.firstName} {contact.lastName}
                  </p>
                  <div className="mt-1 grid gap-1 text-sm text-zinc-600 dark:text-zinc-400 sm:grid-cols-3">
                    <span>{contact.email ?? "No email"}</span>
                    <span>{contact.phone ?? "No phone"}</span>
                    <span>{contact.title ?? "No role"}</span>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Leads</CardTitle>
            <CardDescription>Open or historical leads tied to this account.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {company.leads.length === 0 ? (
              <p className="text-sm text-zinc-600 dark:text-zinc-400">No leads yet.</p>
            ) : (
              company.leads.map((lead) => (
                <div
                  key={lead.id}
                  className="flex items-start justify-between gap-3 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800"
                >
                  <div>
                    <p className="font-medium">
                      {lead.firstName} {lead.lastName}
                    </p>
                    <p className="text-sm text-zinc-600 dark:text-zinc-400">
                      {lead.title ?? lead.email ?? lead.phone ?? "No details"}
                    </p>
                  </div>
                  <Badge variant={statusVariant(lead.status)}>
                    {lead.status.toLowerCase()}
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Deals</CardTitle>
            <CardDescription>Revenue opportunities for this company.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {company.deals.length === 0 ? (
              <p className="text-sm text-zinc-600 dark:text-zinc-400">No deals yet.</p>
            ) : (
              company.deals.map((deal) => (
                <div
                  key={deal.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800"
                >
                  <div>
                    <p className="font-medium">{deal.title}</p>
                    <p className="text-sm text-zinc-600 dark:text-zinc-400">
                      {formatMoney(deal.value, deal.currency)}
                    </p>
                  </div>
                  <Badge variant={statusVariant(deal.status)}>
                    {deal.status.toLowerCase()}
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Activity Timeline</CardTitle>
            <CardDescription>Company creation, contact, deal, and note activity.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {company.activityLogs.length === 0 ? (
              <p className="text-sm text-zinc-600 dark:text-zinc-400">No activity yet.</p>
            ) : (
              company.activityLogs.map((activity) => (
                <div
                  key={activity.id}
                  className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-medium">{activity.action}</p>
                    <span className="shrink-0 text-xs text-zinc-500">
                      {activity.occurredAt.toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                    {activity.description ?? activity.subject ?? activity.type}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
