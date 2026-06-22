"use server";

import bcrypt from "bcryptjs";
import { randomUUID } from "crypto";
import { AuthError } from "next-auth";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { signIn } from "@/lib/auth";
import {
  createPasswordResetToken,
  resetPasswordFromToken,
} from "@/server/auth/password-reset";

const registerSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email().max(255),
  password: z.string().min(8).max(200),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

const forgotSchema = z.object({
  email: z.string().email().max(255),
});

const resetSchema = z.object({
  userId: z.string().min(1),
  token: z.string().min(1),
  newPassword: z.string().min(8).max(200),
});

function createOrganizationSlug(name: string) {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);

  return `${base || "workspace"}-${randomUUID().slice(0, 8)}`;
}

export async function registerAction(raw: unknown) {
  const parsed = registerSchema.safeParse(raw);
  if (!parsed.success) return { ok: false as const, message: "Invalid input." };

  const email = parsed.data.email.toLowerCase();
  const existing = await prisma.user.findFirst({
    where: { email },
    select: { id: true },
  });
  if (existing) return { ok: false as const, message: "Email already in use." };

  await prisma.$transaction(async (tx) => {
    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    const user = await tx.user.create({
      data: {
        name: parsed.data.name,
        email,
        passwordHash,
      },
    });

    await tx.organization.create({
      data: {
        name: `${parsed.data.name}'s workspace`,
        slug: createOrganizationSlug(parsed.data.name),
        memberships: {
          create: {
            userId: user.id,
            role: "OWNER",
          },
        },
      },
    });
  });

  return { ok: true as const };
}

export async function loginAction(raw: unknown) {
  const parsed = loginSchema.safeParse(raw);
  if (!parsed.success) return { ok: false as const, message: "Invalid input." };

  try {
    await signIn("credentials", {
      email: parsed.data.email.toLowerCase(),
      password: parsed.data.password,
      redirectTo: "/app",
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return { ok: false as const, message: "Invalid email or password." };
    }
    throw error;
  }

  return { ok: true as const };
}

export async function forgotPasswordAction(raw: unknown) {
  const parsed = forgotSchema.safeParse(raw);
  if (!parsed.success) return { ok: true as const }; // don't leak

  const email = parsed.data.email.toLowerCase();
  const token = await createPasswordResetToken(email);

  // Production: send email. Dev: log link.
  if (token) {
    const baseUrl = process.env.AUTH_URL || "http://localhost:3000";
    const url = new URL("/reset-password", baseUrl);
    url.searchParams.set("uid", token.userId);
    url.searchParams.set("token", token.token);
    console.log("[flowcrm] Password reset link:", url.toString());
  }

  return { ok: true as const };
}

export async function resetPasswordAction(raw: unknown) {
  const parsed = resetSchema.safeParse(raw);
  if (!parsed.success) return { ok: false as const, message: "Invalid input." };

  const res = await resetPasswordFromToken({
    userId: parsed.data.userId,
    token: parsed.data.token,
    newPassword: parsed.data.newPassword,
  });

  if (!res.ok) {
    return {
      ok: false as const,
      message: res.reason === "EXPIRED" ? "Token expired." : "Invalid token.",
    };
  }

  return { ok: true as const };
}
