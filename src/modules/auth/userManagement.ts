import { prisma } from "@/lib/prisma";
import type { PlatformRole } from "./permissions";
import { isPlatformRole } from "@/lib/auth/sessionConstants";
import { ensureUserProfileForLogin } from "./userProfile";

export type AdminUserListInput = {
  role?: PlatformRole | "all";
  status?: string;
  search?: string;
  page?: number;
  pageSize?: number;
};

export type AdminUserMutationInput = {
  actorId: string;
  actorRole: PlatformRole;
  email: string;
  name?: string | null;
  role: PlatformRole;
};

export type AdminUserUpdateInput = {
  actorId: string;
  actorRole: PlatformRole;
  userId: string;
  role?: PlatformRole;
  status?: "active" | "inactive";
  name?: string | null;
};

function assertCanManageRole(actorRole: PlatformRole, targetRole: PlatformRole) {
  if (targetRole === "super_admin" && actorRole !== "super_admin") {
    throw new Error("Only a Super Admin can create or assign the Super Admin role.");
  }
}

async function writeAuditLog(input: { actorId: string; action: string; entityId?: string; payload?: unknown }) {
  try {
    await prisma.prodAuditLog.create({
      data: {
        actorId: input.actorId,
        action: input.action,
        entityType: "User",
        entityId: input.entityId,
        payloadJson: JSON.stringify(input.payload ?? {}),
      },
    });
  } catch {
    // Audit logging must not block user management on legacy databases that have not created ProdAuditLog yet.
  }
}

export async function listAdminUsers(input: AdminUserListInput = {}) {
  const page = Math.max(1, input.page || 1);
  const pageSize = Math.min(100, Math.max(1, input.pageSize || 25));
  const where: Record<string, unknown> = {};
  if (input.role && input.role !== "all") where.role = input.role;
  if (input.status) where.status = input.status;
  if (input.search) {
    where.OR = [
      { email: { contains: input.search } },
      { name: { contains: input.search } },
    ];
  }

  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        status: true,
        lastLoginAt: true,
        createdAt: true,
        studentProfile: { select: { targetBand: true, moduleType: true, onboardingStatus: true } },
        teacherProfile: { select: { bio: true } },
      },
    }),
  ]);

  return {
    users,
    pagination: {
      total,
      page,
      pageSize,
      pageCount: Math.max(1, Math.ceil(total / pageSize)),
    },
  };
}

export async function createManagedUser(input: AdminUserMutationInput) {
  assertCanManageRole(input.actorRole, input.role);
  const user = await ensureUserProfileForLogin({ email: input.email, role: input.role, name: input.name ?? null });
  await writeAuditLog({ actorId: input.actorId, action: "user.create_or_update", entityId: user.id, payload: { role: input.role } });
  return user;
}

export async function updateManagedUser(input: AdminUserUpdateInput) {
  const existing = await prisma.user.findUnique({ where: { id: input.userId } });
  if (!existing) throw new Error("User not found.");

  const nextRole = input.role && isPlatformRole(input.role) ? input.role : (existing.role as PlatformRole);
  assertCanManageRole(input.actorRole, nextRole);

  const user = await prisma.user.update({
    where: { id: input.userId },
    data: {
      role: nextRole,
      status: input.status ?? existing.status,
      name: input.name === undefined ? existing.name : input.name,
    },
  });

  if (nextRole === "student") {
    await prisma.studentProfile.upsert({ where: { userId: user.id }, update: {}, create: { userId: user.id } });
  }
  if (nextRole === "teacher") {
    await prisma.teacherProfile.upsert({ where: { userId: user.id }, update: {}, create: { userId: user.id } });
  }

  await writeAuditLog({
    actorId: input.actorId,
    action: "user.update",
    entityId: user.id,
    payload: { previousRole: existing.role, nextRole, previousStatus: existing.status, nextStatus: user.status },
  });
  return user;
}