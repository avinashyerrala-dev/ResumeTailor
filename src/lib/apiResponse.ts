import "server-only";

export function securityHeaders() {
  return {
    "Cache-Control": "no-store",
    Pragma: "no-cache",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "same-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  } as Record<string, string>;
}

export function jsonResponse(status: number, data: unknown, extraHeaders?: Record<string, string>) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...securityHeaders(),
      ...(extraHeaders ?? {}),
    },
  });
}

export function jsonError(status: number, error: string, message?: string) {
  const body = message ? { error, message } : { error };
  return jsonResponse(status, body);
}
