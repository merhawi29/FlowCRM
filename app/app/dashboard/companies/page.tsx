import { Building2, ChevronLeft, ChevronRight, Search } from "lucide-react";
import Link from "next/link";

import { CompanyForm } from "@/components/companies/company-form";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { getCompanies } from "@/server/actions/company-actions";

type CompaniesPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function createPageHref(params: {
  search?: string;
  industry?: string;
  sort?: string;
  page: number;
}) {
  const query = new URLSearchParams();
  if (params.search) query.set("search", params.search);
  if (params.industry) query.set("industry", params.industry);
  if (params.sort) query.set("sort", params.sort);
  query.set("page", String(params.page));
  return `/app/dashboard/companies?${query.toString()}`;
}

function statusVariant(status: string) {
  if (status === "ACTIVE") return "success";
  if (status === "PROSPECT") return "warning";
  return "default";
}

export default async function CompaniesPage({ searchParams }: CompaniesPageProps) {
  const params = await searchParams;
  const search = firstParam(params.search) ?? "";
  const industry = firstParam(params.industry) ?? "";
  const sort = firstParam(params.sort) === "asc" ? "asc" : "desc";
  const page = Number(firstParam(params.page) ?? "1");

  const result = await getCompanies({
    search,
    industry,
    sort,
    page: Number.isFinite(page) ? page : 1,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Companies</h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Manage every account connected to your CRM.
          </p>
        </div>
        <a href="#add-company" className={cn(buttonVariants(), "w-fit")}>
          <Building2 className="mr-2 h-4 w-4" />
          Add Company
        </a>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Company List</CardTitle>
          <CardDescription>
            Search, filter, sort, and open account records.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form className="grid gap-3 md:grid-cols-[1fr_220px_160px_auto]" action="/app/dashboard/companies">
            <label className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                name="search"
                defaultValue={search}
                placeholder="Search company"
                className="h-10 w-full rounded-md border border-zinc-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-950"
              />
            </label>

            <select
              name="industry"
              defaultValue={industry}
              className="h-10 rounded-md border border-zinc-200 bg-white px-3 text-sm outline-none focus:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-950"
            >
              <option value="">All industries</option>
              {result.industries.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>

            <select
              name="sort"
              defaultValue={sort}
              className="h-10 rounded-md border border-zinc-200 bg-white px-3 text-sm outline-none focus:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-950"
            >
              <option value="desc">Newest first</option>
              <option value="asc">Oldest first</option>
            </select>

            <button className={buttonVariants({ variant: "outline" })} type="submit">
              Apply
            </button>
          </form>

          {!result.ok ? (
            <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
              {result.message}
            </div>
          ) : result.companies.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-zinc-300 p-10 text-center dark:border-zinc-800">
              <Building2 className="h-9 w-9 text-zinc-500" />
              <p className="mt-3 text-sm font-medium">No companies found</p>
              <p className="mt-1 max-w-md text-sm text-zinc-600 dark:text-zinc-400">
                Add your first company or adjust the filters to widen the list.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-left text-sm">
                <thead className="border-b border-zinc-200 text-xs uppercase text-zinc-500 dark:border-zinc-800">
                  <tr>
                    <th className="px-3 py-3 font-medium">Company</th>
                    <th className="px-3 py-3 font-medium">Industry</th>
                    <th className="px-3 py-3 font-medium">Website</th>
                    <th className="px-3 py-3 font-medium">Email</th>
                    <th className="px-3 py-3 font-medium">Phone</th>
                    <th className="px-3 py-3 font-medium">Contacts</th>
                    <th className="px-3 py-3 font-medium">Deals</th>
                    <th className="px-3 py-3 font-medium">Created</th>
                    <th className="px-3 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {result.companies.map((company) => (
                    <tr key={company.id}>
                      <td className="px-3 py-3">
                        <Link
                          href={`/app/dashboard/companies/${company.id}`}
                          className="font-medium text-zinc-950 hover:underline dark:text-zinc-50"
                        >
                          {company.name}
                        </Link>
                      </td>
                      <td className="px-3 py-3">{company.industry ?? "Not set"}</td>
                      <td className="px-3 py-3">
                        {company.website ? (
                          <a
                            className="text-zinc-700 hover:underline dark:text-zinc-300"
                            href={company.website}
                            rel="noreferrer"
                            target="_blank"
                          >
                            {company.website.replace(/^https?:\/\//, "")}
                          </a>
                        ) : (
                          "Not set"
                        )}
                      </td>
                      <td className="px-3 py-3">{company.email ?? "Not set"}</td>
                      <td className="px-3 py-3">{company.phone ?? "Not set"}</td>
                      <td className="px-3 py-3">{company._count.customers}</td>
                      <td className="px-3 py-3">{company._count.deals}</td>
                      <td className="px-3 py-3">
                        {company.createdAt.toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </td>
                      <td className="px-3 py-3">
                        <Badge variant={statusVariant(company.status)}>
                          {company.status.toLowerCase()}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex flex-col gap-3 border-t border-zinc-200 pt-4 text-sm dark:border-zinc-800 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-zinc-600 dark:text-zinc-400">
              Page {result.pagination.page} of {result.pagination.pageCount} ·{" "}
              {result.pagination.total.toLocaleString()} companies
            </p>
            <div className="flex gap-2">
              <Link
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  result.pagination.page <= 1 && "pointer-events-none opacity-50",
                )}
                href={createPageHref({
                  search,
                  industry,
                  sort,
                  page: Math.max(1, result.pagination.page - 1),
                })}
              >
                <ChevronLeft className="mr-1 h-4 w-4" />
                Previous
              </Link>
              <Link
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  result.pagination.page >= result.pagination.pageCount &&
                    "pointer-events-none opacity-50",
                )}
                href={createPageHref({
                  search,
                  industry,
                  sort,
                  page: Math.min(result.pagination.pageCount, result.pagination.page + 1),
                })}
              >
                Next
                <ChevronRight className="ml-1 h-4 w-4" />
              </Link>
            </div>
          </div>
        </CardContent>
      </Card>

      <div id="add-company">
        <CompanyForm />
      </div>
    </div>
  );
}
