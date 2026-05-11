export function diagnosticsAllowed(request: Request) {
  const secret = process.env.HEALTHCHECK_SECRET;
  if (!secret) return false;
  return request.headers.get("x-healthcheck-secret") === secret;
}

export function publicDiagnostics<T extends string>(items: T[]) {
  return {
    count: items.length,
    availableWithSecret: items.length > 0,
  };
}
