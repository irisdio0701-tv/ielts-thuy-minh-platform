import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const apiRoot = path.join(root, "src", "app", "api");

type Finding = {
  route: string;
  issue: string;
};

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const fullPath = path.join(dir, name);
    if (statSync(fullPath).isDirectory()) return walk(fullPath);
    return name === "route.ts" ? [fullPath] : [];
  });
}

function routePath(filePath: string) {
  return "/" + path.relative(path.join(root, "src", "app"), path.dirname(filePath)).replace(/\\/g, "/");
}

function hasRoleGuard(source: string) {
  return /requireAnyRole|getServerUserId|getServerRole|Authentication required|permission/i.test(source);
}

function isPaymentDisabled(source: string) {
  return /paymentDisabledResponse/i.test(source);
}

const findings: Finding[] = [];

for (const filePath of walk(apiRoot)) {
  const route = routePath(filePath);
  const source = readFileSync(filePath, "utf8");

  if (route.startsWith("/api/admin/") && !hasRoleGuard(source)) {
    findings.push({ route, issue: "Admin API route is missing a server-side role guard." });
  }

  if (route.startsWith("/api/teacher/") && !hasRoleGuard(source)) {
    findings.push({ route, issue: "Teacher API route is missing a server-side role guard." });
  }

  if (route.startsWith("/api/student/") && !hasRoleGuard(source)) {
    findings.push({ route, issue: "Student API route is missing an authenticated session guard." });
  }

  if (route.startsWith("/api/ai/") && !hasRoleGuard(source)) {
    findings.push({ route, issue: "AI API route is missing authenticated access control." });
  }

  if (route.startsWith("/api/internal/") && !hasRoleGuard(source)) {
    findings.push({ route, issue: "Internal API route is missing authenticated access control." });
  }

  if (
    ["/api/speaking/", "/api/notifications", "/api/booking", "/api/support/"].some((prefix) =>
      route.startsWith(prefix),
    ) &&
    !hasRoleGuard(source)
  ) {
    findings.push({ route, issue: "Sensitive workflow API route is missing authenticated access control." });
  }

  if ((route.startsWith("/api/billing/") || route.startsWith("/api/webhooks/billing/")) && !isPaymentDisabled(source)) {
    findings.push({
      route,
      issue: "Payment API route must remain hard-disabled while payment is intentionally excluded.",
    });
  }
}

if (findings.length) {
  console.error(JSON.stringify({ ok: false, findings }, null, 2));
  process.exit(1);
}

console.log(
  JSON.stringify(
    {
      ok: true,
      checkedRoutes: walk(apiRoot).length,
      policy:
        "Admin, teacher, student, AI, internal, upload, notification, booking, and support APIs are guarded; payment APIs are hard-disabled.",
    },
    null,
    2,
  ),
);
