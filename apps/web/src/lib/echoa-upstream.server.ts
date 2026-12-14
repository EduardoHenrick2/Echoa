// Server-side entry point shared by the BFF and authenticated Server Components.
if (typeof window !== "undefined") throw new Error("Echoa upstream configuration is server-only.");

export function echoaPreviewLoginOnly() {
  return process.env.VERCEL_ENV === "preview"
    && process.env.VERCEL_GIT_COMMIT_REF === "codex/echoa-private-login-test"
    && process.env.ECHOA_PREVIEW_PILOT_ENABLED === "true";
}

export function echoaOwnerLoginOnly() {
  return process.env.VERCEL_ENV === "production" && process.env.ECHOA_OWNER_LOGIN_ONLY === "true";
}

export function echoaUpstream(path: string, initialHeaders?: HeadersInit) {
  const apiBaseUrl = process.env.ECHOA_API_URL;
  if (!apiBaseUrl || !path.startsWith("/api/v1/")) return null;

  try {
    const configured = new URL(apiBaseUrl);
    const url = new URL(path, configured);
    if (url.origin !== configured.origin || !["http:", "https:"].includes(url.protocol) ||
        url.username || url.password) return null;

    const headers = new Headers(initialHeaders);
    headers.delete("X-Echoa-Gateway");
    const gatewaySecret = echoaPreviewLoginOnly()
      ? process.env.ECHOA_PREVIEW_PILOT_GATEWAY_SECRET
      : echoaOwnerLoginOnly() ? process.env.ECHOA_OWNER_GATEWAY_SECRET : process.env.ECHOA_GATEWAY_SECRET;
    if (echoaOwnerLoginOnly() && !gatewaySecret) return null;
    if (gatewaySecret) {
      if (url.protocol !== "https:") return null;
      headers.set("X-Echoa-Gateway", gatewaySecret);
    }
    return { url, headers };
  } catch {
    return null;
  }
}
