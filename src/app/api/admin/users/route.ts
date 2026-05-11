import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { isPlatformRole } from "@/lib/auth/sessionConstants";
import { createManagedUser, listAdminUsers, updateManagedUser } from "@/modules/auth/userManagement";

export async function GET(request: Request) {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const roleParam = url.searchParams.get("role") || "all";
  const role = roleParam === "all" || isPlatformRole(roleParam) ? roleParam : "all";
  const data = await listAdminUsers({
    role,
    status: url.searchParams.get("status") || undefined,
    search: url.searchParams.get("search") || undefined,
    page: Number(url.searchParams.get("page") || 1),
    pageSize: Number(url.searchParams.get("pageSize") || 25),
  });
  return NextResponse.json({ ok: true, data });
}

export async function POST(request: Request) {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => ({}));
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const role = isPlatformRole(body.role) ? body.role : "student";
  if (!email) return NextResponse.json({ ok: false, error: "Email is required." }, { status: 400 });

  try {
    const user = await createManagedUser({ actorId: auth.userId, actorRole: auth.role, email, role, name: body.name ?? null });
    return NextResponse.json({ ok: true, data: user });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Unable to create user." }, { status: 400 });
  }
}

export async function PATCH(request: Request) {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => ({}));
  const userId = typeof body.userId === "string" ? body.userId : "";
  if (!userId) return NextResponse.json({ ok: false, error: "userId is required." }, { status: 400 });

  try {
    const user = await updateManagedUser({
      actorId: auth.userId,
      actorRole: auth.role,
      userId,
      role: isPlatformRole(body.role) ? body.role : undefined,
      status: body.status === "active" || body.status === "inactive" ? body.status : undefined,
      name: typeof body.name === "string" ? body.name : undefined,
    });
    return NextResponse.json({ ok: true, data: user });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Unable to update user." }, { status: 400 });
  }
}