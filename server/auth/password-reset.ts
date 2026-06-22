import "server-only";
import crypto from "crypto";
import bcrypt from "bcryptjs";

import { prisma } from "@/lib/prisma";

const RESET_TOKEN_TTL_MINUTES = 30;

function hashToken(token: string) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function generateResetToken() {
  const token = crypto.randomBytes(32).toString("hex");
  return { token, tokenHash: hashToken(token) };
}

export async function createPasswordResetToken(email: string) {
  const user = await prisma.user.findFirst({
    where: { email, deletedAt: null },
    select: { id: true, email: true },
  });
  // Don't leak user existence
  if (!user) return null;

  const { token, tokenHash } = generateResetToken();
  const expires = new Date(Date.now() + RESET_TOKEN_TTL_MINUTES * 60_000);

  await prisma.verificationToken.create({
    data: {
      identifier: `password-reset:${user.id}`,
      token: tokenHash,
      expires,
    },
  });

  return { token, userId: user.id, email: user.email, expires };
}

export async function resetPasswordFromToken(input: {
  userId: string;
  token: string;
  newPassword: string;
}) {
  const tokenHash = hashToken(input.token);

  const record = await prisma.verificationToken.findFirst({
    where: {
      identifier: `password-reset:${input.userId}`,
      token: tokenHash,
    },
  });
  if (!record) return { ok: false as const, reason: "INVALID_TOKEN" as const };
  if (record.expires < new Date())
    return { ok: false as const, reason: "EXPIRED" as const };

  const passwordHash = await bcrypt.hash(input.newPassword, 12);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: input.userId },
      data: { passwordHash },
    }),
    prisma.verificationToken.delete({
      where: {
        identifier_token: {
          identifier: record.identifier,
          token: record.token,
        },
      },
    }),
    prisma.session.deleteMany({
      where: { userId: input.userId },
    }),
  ]);

  return { ok: true as const };
}

