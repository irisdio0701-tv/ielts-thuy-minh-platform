import type { PlatformRole } from "./permissions";
import { prisma } from "@/lib/prisma";

export type LoginProfileInput = {
  email: string;
  role: PlatformRole;
  name?: string | null;
  image?: string | null;
  authProviderId?: string | null;
};

function normalizePlatformRole(role: PlatformRole) {
  return role || "student";
}

export async function ensureUserProfileForLogin(input: LoginProfileInput) {
  const email = input.email.trim().toLowerCase();
  const role = normalizePlatformRole(input.role);

  const user = await prisma.user.upsert({
    where: { email },
    update: {
      role,
      name: input.name ?? undefined,
      image: input.image ?? undefined,
      authProviderId: input.authProviderId ?? undefined,
      status: "active",
      lastLoginAt: new Date(),
    },
    create: {
      email,
      role,
      name: input.name ?? null,
      image: input.image ?? null,
      authProviderId: input.authProviderId ?? null,
      status: "active",
      lastLoginAt: new Date(),
    },
  });

  if (role === "student") {
    await prisma.studentProfile.upsert({
      where: { userId: user.id },
      update: {},
      create: { userId: user.id },
    });
  }

  if (role === "teacher") {
    await prisma.teacherProfile.upsert({
      where: { userId: user.id },
      update: {},
      create: { userId: user.id },
    });
  }

  return user;
}