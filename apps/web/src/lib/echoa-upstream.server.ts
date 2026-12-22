// Server-side entry point shared by the BFF and authenticated Server Components.
if (typeof window !== "undefined") throw new Error("Echoa upstream configuration is server-only.");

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
    headers.delete("X-Echoa-Client-IP");
    const gatewaySecret = process.env.ECHOA_GATEWAY_SECRET;
    if (gatewaySecret) {
      if (url.protocol !== "https:") return null;
      headers.set("X-Echoa-Gateway", gatewaySecret);
    }
    return { url, headers };
  } catch {
    return null;
  }
}
