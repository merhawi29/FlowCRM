import { CompanyStatus } from "@prisma/client";
import { z } from "zod";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => (value ? value : undefined));

export const companySchema = z.object({
  name: z.string().trim().min(2, "Company name is required.").max(160),
  industry: optionalText(120),
  website: optionalText(255).refine(
    (value) => !value || /^https?:\/\/.+\..+/.test(value),
    "Website must start with http:// or https://.",
  ),
  email: optionalText(255).refine(
    (value) => !value || z.string().email().safeParse(value).success,
    "Enter a valid email address.",
  ),
  phone: optionalText(40),
  address: optionalText(255),
  country: optionalText(120),
  size: optionalText(80),
  description: optionalText(2_000),
  status: z.enum(CompanyStatus).default("ACTIVE"),
});

export type CompanyFormValues = z.input<typeof companySchema>;
export type CompanyInput = z.output<typeof companySchema>;
