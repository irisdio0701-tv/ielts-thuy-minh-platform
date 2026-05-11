export type PlatformRole = "student" | "teacher" | "admin" | "super_admin";
export type Permission =
  | "student:practice"
  | "student:mock_test"
  | "student:own_feedback"
  | "teacher:review_writing"
  | "teacher:review_speaking"
  | "teacher:create_content"
  | "teacher:submit_review"
  | "admin:manage_users"
  | "admin:manage_content"
  | "admin:publish_content"
  | "admin:view_reports"
  | "super_admin:manage_admins";

export const rolePermissions: Record<PlatformRole, Permission[]> = {
  student: ["student:practice", "student:mock_test", "student:own_feedback"],
  teacher: ["student:practice", "teacher:review_writing", "teacher:review_speaking", "teacher:create_content", "teacher:submit_review"],
  admin: ["admin:manage_users", "admin:manage_content", "admin:publish_content", "admin:view_reports", "teacher:review_writing", "teacher:review_speaking"],
  super_admin: ["admin:manage_users", "admin:manage_content", "admin:publish_content", "admin:view_reports", "super_admin:manage_admins", "teacher:review_writing", "teacher:review_speaking"],
};

export function hasPermission(role: PlatformRole, permission: Permission) {
  return rolePermissions[role]?.includes(permission) ?? false;
}

export function dashboardForRole(role: PlatformRole) {
  if (role === "teacher") return "/teacher";
  if (role === "admin" || role === "super_admin") return "/admin";
  return "/dashboard";
}

export function canAccessPath(role: PlatformRole, path: string) {
  if (path.startsWith("/admin")) return role === "admin" || role === "super_admin";
  if (path.startsWith("/teacher")) return role === "teacher" || role === "admin" || role === "super_admin";
  return true;
}

export const protectedRoutePolicy = {
  unauthenticatedRedirect: "/login",
  unauthorizedFallback: "/access-denied",
  sessionPersistence: "httpOnly cookie session with server-side role checks",
  auditLogActions: ["login", "role_change", "user_deactivation", "question_publish", "question_rejection", "answer_key_verification", "writing_score_override", "speaking_score_override"],
};
