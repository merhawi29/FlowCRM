import { prisma } from "@/lib/prisma";
import { getPrimaryMembership } from "@/lib/org";
import { requireAuth } from "@/lib/session";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { RevenueChart, LeadsChart } from "@/components/dashboard/charts";
import {
  ArrowUpRight,
  Building2,
  CheckCircle2,
  DollarSign,
  Target,
  UserPlus,
} from "lucide-react";

const revenueData = [
  { name: "Jan", value: 18000 },
  { name: "Feb", value: 22000 },
  { name: "Mar", value: 21000 },
  { name: "Apr", value: 26000 },
  { name: "May", value: 31000 },
  { name: "Jun", value: 36000 },
];

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function addMonths(date: Date, months: number) {
  return new Date(date.getFullYear(), date.getMonth() + months, 1);
}

function buildLeadChart(leads: { createdAt: Date }[]) {
  const now = new Date();
  const firstMonth = addMonths(startOfMonth(now), -5);
  const buckets = Array.from({ length: 6 }, (_, index) => {
    const date = addMonths(firstMonth, index);
    return {
      key: `${date.getFullYear()}-${date.getMonth()}`,
      name: date.toLocaleString("en-US", { month: "short" }),
      value: 0,
    };
  });
  const bucketMap = new Map(buckets.map((bucket) => [bucket.key, bucket]));

  for (const lead of leads) {
    const key = `${lead.createdAt.getFullYear()}-${lead.createdAt.getMonth()}`;
    const bucket = bucketMap.get(key);
    if (bucket) bucket.value += 1;
  }

  return buckets.map(({ name, value }) => ({ name, value }));
}

function formatPercentChange(current: number, previous: number) {
  if (previous === 0) return current > 0 ? "+100%" : "0%";
  const change = ((current - previous) / previous) * 100;
  return `${change >= 0 ? "+" : ""}${change.toFixed(1)}%`;
}

export default async function AppHomePage() {
  const session = await requireAuth();
  const userId = (session.user as unknown as { id: string }).id;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, platformRole: true },
  });
  const membership = await getPrimaryMembership(userId);

  const now = new Date();
  const currentMonth = startOfMonth(now);
  const previousMonth = addMonths(currentMonth, -1);
  const nextMonth = addMonths(currentMonth, 1);

  const [
    totalLeads,
    currentMonthLeads,
    previousMonthLeads,
    recentLeads,
    recentActivities,
    totalCompanies,
    recentCompanies,
  ] =
    membership
      ? await Promise.all([
          prisma.lead.count({
            where: { organizationId: membership.organizationId, deletedAt: null },
          }),
          prisma.lead.count({
            where: {
              organizationId: membership.organizationId,
              deletedAt: null,
              createdAt: { gte: currentMonth, lt: nextMonth },
            },
          }),
          prisma.lead.count({
            where: {
              organizationId: membership.organizationId,
              deletedAt: null,
              createdAt: { gte: previousMonth, lt: currentMonth },
            },
          }),
          prisma.lead.findMany({
            where: {
              organizationId: membership.organizationId,
              deletedAt: null,
              createdAt: { gte: addMonths(currentMonth, -5), lt: nextMonth },
            },
            select: { createdAt: true },
          }),
          prisma.activityLog.findMany({
            where: { organizationId: membership.organizationId, deletedAt: null },
            orderBy: { occurredAt: "desc" },
            take: 3,
            select: { id: true, action: true, subject: true, description: true, type: true },
          }),
          prisma.company.count({
            where: { organizationId: membership.organizationId, deletedAt: null },
          }),
          prisma.company.findMany({
            where: { organizationId: membership.organizationId, deletedAt: null },
            orderBy: { createdAt: "desc" },
            take: 5,
            select: {
              id: true,
              name: true,
              industry: true,
              status: true,
              createdAt: true,
              _count: { select: { customers: true, deals: true } },
            },
          }),
        ])
      : [0, 0, 0, [], [], 0, []];
  const leadsData = buildLeadChart(recentLeads);
  const leadChange = formatPercentChange(currentMonthLeads, previousMonthLeads);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Welcome back{user?.name ? `, ${user.name}` : ""}</h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Here is your sales performance and team activity.
          </p>
        </div>
        <Badge variant="default" className="w-fit">
          {user?.platformRole ?? "CUSTOMER"} account
        </Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
            <DollarSign className="h-4 w-4 text-zinc-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold">$362,400</div>
            <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">+18.2% from last month</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm font-medium">New Leads</CardTitle>
            <UserPlus className="h-4 w-4 text-zinc-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold">{totalLeads.toLocaleString()}</div>
            <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
              {leadChange} from last month
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm font-medium">Conversion Rate</CardTitle>
            <Target className="h-4 w-4 text-zinc-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold">24.8%</div>
            <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">+3.1% from last month</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm font-medium">Total Companies</CardTitle>
            <Building2 className="h-4 w-4 text-zinc-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold">{totalCompanies.toLocaleString()}</div>
            <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
              Active account records
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Revenue Overview</CardTitle>
            <CardDescription>Monthly revenue trend for the current year.</CardDescription>
          </CardHeader>
          <CardContent>
            <RevenueChart data={revenueData} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Lead Generation</CardTitle>
            <CardDescription>
              Leads captured per month{membership ? ` for ${membership.organization.name}` : ""}.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <LeadsChart data={leadsData} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Activities</CardTitle>
          <CardDescription>Latest actions from your sales team.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {(recentActivities.length > 0
              ? recentActivities.map((activity) => ({
                  title: activity.action,
                  detail: activity.description ?? activity.subject ?? "No details recorded.",
                  icon:
                    activity.type === "LEAD_CONVERTED" || activity.type === "SYSTEM"
                      ? CheckCircle2
                      : activity.type === "DEAL_STAGE_CHANGED"
                        ? ArrowUpRight
                        : UserPlus,
                  badge: activity.type.replaceAll("_", " "),
                }))
              : [
                  {
                    title: membership ? "No recent activity yet" : "No organization found",
                    detail: membership
                      ? "Lead and sales activity will appear here as your team works."
                      : "Create a new account to get an organization workspace, or add one for this user.",
                    icon: CheckCircle2,
                    badge: "Status",
                  },
                ]
            ).map((item) => (
              <div
                key={item.title}
                className="flex items-start justify-between gap-4 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div className="rounded-md bg-zinc-100 p-2 dark:bg-zinc-900">
                    <item.icon className="h-4 w-4 text-zinc-700 dark:text-zinc-300" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{item.title}</p>
                    <p className="text-sm text-zinc-600 dark:text-zinc-400">{item.detail}</p>
                  </div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-2">
                  <Badge variant="default">{item.badge}</Badge>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recent Companies</CardTitle>
          <CardDescription>Latest account records added to your CRM.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {recentCompanies.length === 0 ? (
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                No companies yet. Add companies from the Companies section.
              </p>
            ) : (
              recentCompanies.map((company) => (
                <Link
                  key={company.id}
                  href={`/app/dashboard/companies/${company.id}`}
                  className="flex items-start justify-between gap-4 rounded-lg border border-zinc-200 p-3 transition-colors hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{company.name}</p>
                    <p className="text-sm text-zinc-600 dark:text-zinc-400">
                      {company.industry ?? "No industry"} · {company._count.customers} contacts ·{" "}
                      {company._count.deals} deals
                    </p>
                  </div>
                  <Badge variant={company.status === "ACTIVE" ? "success" : "default"}>
                    {company.status.toLowerCase()}
                  </Badge>
                </Link>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Signed in user</CardTitle>
          <CardDescription>Quick auth sanity details.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-1 text-sm">
          <p>
            <span className="font-medium">Email:</span> {user?.email}
          </p>
          <p>
            <span className="font-medium">Role:</span> {user?.platformRole ?? "CUSTOMER"}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
