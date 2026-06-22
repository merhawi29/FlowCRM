"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Building2, Loader2, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import { createCompany } from "@/server/actions/company-actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  companySchema,
  type CompanyFormValues,
  type CompanyInput,
} from "@/lib/validations/company";

const inputClass =
  "h-10 w-full rounded-md border border-zinc-200 bg-white px-3 text-sm outline-none transition-colors placeholder:text-zinc-400 focus:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:border-zinc-600";

const textareaClass =
  "min-h-24 w-full rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm outline-none transition-colors placeholder:text-zinc-400 focus:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:border-zinc-600";

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-xs text-red-600 dark:text-red-400">{message}</p>;
}

export function CompanyForm() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CompanyFormValues>({
    resolver: zodResolver(companySchema),
    defaultValues: {
      name: "",
      industry: "",
      website: "",
      email: "",
      phone: "",
      address: "",
      country: "",
      size: "",
      description: "",
      status: "ACTIVE",
    },
  });

  function onSubmit(values: CompanyFormValues) {
    setMessage(null);
    setServerError(null);

    startTransition(async () => {
      const parsed = companySchema.parse(values) satisfies CompanyInput;
      const result = await createCompany(parsed);

      if (!result.ok) {
        setServerError(result.message);
        return;
      }

      reset();
      setMessage(result.message ?? "Company created.");
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Building2 className="h-4 w-4" />
          Add Company
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form className="grid gap-4" onSubmit={handleSubmit(onSubmit)}>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="space-y-1.5">
              <span className="text-sm font-medium">Company Name</span>
              <input className={inputClass} placeholder="Acme Inc." {...register("name")} />
              <FieldError message={errors.name?.message} />
            </label>

            <label className="space-y-1.5">
              <span className="text-sm font-medium">Industry</span>
              <input className={inputClass} placeholder="Software" {...register("industry")} />
              <FieldError message={errors.industry?.message} />
            </label>

            <label className="space-y-1.5">
              <span className="text-sm font-medium">Website</span>
              <input className={inputClass} placeholder="https://example.com" {...register("website")} />
              <FieldError message={errors.website?.message} />
            </label>

            <label className="space-y-1.5">
              <span className="text-sm font-medium">Email</span>
              <input className={inputClass} placeholder="hello@example.com" {...register("email")} />
              <FieldError message={errors.email?.message} />
            </label>

            <label className="space-y-1.5">
              <span className="text-sm font-medium">Phone</span>
              <input className={inputClass} placeholder="+1 555 0123" {...register("phone")} />
              <FieldError message={errors.phone?.message} />
            </label>

            <label className="space-y-1.5">
              <span className="text-sm font-medium">Country</span>
              <input className={inputClass} placeholder="United States" {...register("country")} />
              <FieldError message={errors.country?.message} />
            </label>

            <label className="space-y-1.5">
              <span className="text-sm font-medium">Company Size</span>
              <input className={inputClass} placeholder="51-200" {...register("size")} />
              <FieldError message={errors.size?.message} />
            </label>

            <label className="space-y-1.5">
              <span className="text-sm font-medium">Status</span>
              <select className={inputClass} {...register("status")}>
                <option value="ACTIVE">Active</option>
                <option value="PROSPECT">Prospect</option>
                <option value="INACTIVE">Inactive</option>
                <option value="ARCHIVED">Archived</option>
              </select>
              <FieldError message={errors.status?.message} />
            </label>
          </div>

          <label className="space-y-1.5">
            <span className="text-sm font-medium">Address</span>
            <input className={inputClass} placeholder="123 Market Street" {...register("address")} />
            <FieldError message={errors.address?.message} />
          </label>

          <label className="space-y-1.5">
            <span className="text-sm font-medium">Description</span>
            <textarea
              className={textareaClass}
              placeholder="Key account notes, fit, relationship context, or background."
              {...register("description")}
            />
            <FieldError message={errors.description?.message} />
          </label>

          {serverError ? (
            <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
              {serverError}
            </p>
          ) : null}

          {message ? (
            <p className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700 dark:border-green-900 dark:bg-green-950 dark:text-green-300">
              {message}
            </p>
          ) : null}

          <div className="flex justify-end">
            <Button type="submit" disabled={isPending}>
              {isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
              Add Company
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
