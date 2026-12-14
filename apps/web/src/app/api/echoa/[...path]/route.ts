import type { NextRequest } from "next/server";
import { echoaOwnerLoginOnly, echoaUpstream } from "../../../../lib/echoa-upstream.server.ts";

type RouteContext = { params: Promise<{ path: string[] }> };

const GET_ROUTES = new Set(["auth/csrf", "auth/confirmEmail", "me", "me/export", "dashboard", "progress", "goals", "achievements", "speaking/history", "vocabulary/reviews", "music/catalog"]);
const POST_ROUTES = new Set([
  "auth/register",
  "auth/login",
  "auth/logout",
  "auth/refresh",
  "auth/resendConfirmationEmail",
  "auth/forgotPassword",
  "auth/resetPassword",
  "tutor/reply",
]);

function isAllowed(path: string, method: string) {
  if (method === "GET") return GET_ROUTES.has(path) || path === "activities" || /^activities\/[a-z0-9-]{1,80}$/i.test(path) || /^music\/tracks\/[a-z0-9-]{1,80}$/i.test(path);
  if (method === "DELETE") return path === "me";
  if (method === "PUT") return path === "goals" || /^attempts\/[0-9a-f-]{36}\/answer$/i.test(path);
  if (method === "PATCH") return path === "me";
  if (method === "POST") {
    return POST_ROUTES.has(path)
      || /^activities\/[a-z0-9-]{1,80}\/attempts$/i.test(path)
      || /^attempts\/[0-9a-f-]{36}\/complete$/i.test(path)
      || path === "vocabulary/cards"
      || /^vocabulary\/cards\/[0-9a-f-]{36}\/review$/i.test(path);
  }
  return false;
}

function echoaCookies(rawCookie: string | null) {
  if (!rawCookie) return "";
  return rawCookie.split(";").map((cookie) => cookie.trim()).filter((cookie) =>
    cookie.startsWith("echoa.auth=") || cookie.startsWith(".AspNetCore.Antiforgery."),
  ).join("; ");
}

async function proxy(request: NextRequest, context: RouteContext) {
  const { path } = await context.params;
  const route = path.join("/");
  if (!isAllowed(route, request.method)) return new Response(null, { status: 404 });
  if (echoaOwnerLoginOnly() && route.startsWith("auth/") &&
      route !== "auth/csrf" && route !== "auth/login" && route !== "auth/logout") {
    return new Response(null, { status: 404, headers: { "cache-control": "no-store" } });
  }

  const target = echoaUpstream(`/api/v1/${route}${request.nextUrl.search}`);
  if (!target) return Response.json({ error: "api_not_configured" }, { status: 503 });
  const { url: destination, headers } = target;
  const cookie = echoaCookies(request.headers.get("cookie"));
  const csrfToken = request.headers.get("X-CSRF-TOKEN");
  const contentType = request.headers.get("content-type");
  const idempotencyKey = request.headers.get("Idempotency-Key");
  if (cookie) headers.set("cookie", cookie);
  if (csrfToken) headers.set("X-CSRF-TOKEN", csrfToken);
  if (contentType) headers.set("content-type", contentType);
  if (idempotencyKey) headers.set("Idempotency-Key", idempotencyKey);

  try {
    const upstream = await fetch(destination, {
      method: request.method,
      headers,
      body: request.method === "GET" ? undefined : await request.arrayBuffer(),
      cache: "no-store",
      redirect: "manual",
    });
    const responseHeaders = new Headers();
    const responseType = upstream.headers.get("content-type");
    const cacheControl = upstream.headers.get("cache-control");
    const location = upstream.headers.get("location");
    if (responseType) responseHeaders.set("content-type", responseType);
    if (route.startsWith("auth/")) {
      responseHeaders.set("cache-control", "no-store");
      responseHeaders.set("referrer-policy", "no-referrer");
    } else if (cacheControl) {
      responseHeaders.set("cache-control", cacheControl);
    }
    if (location) responseHeaders.set("location", location);
    for (const setCookie of upstream.headers.getSetCookie()) {
      responseHeaders.append("set-cookie", setCookie);
    }
    return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
  } catch {
    return Response.json({ error: "api_unavailable" }, { status: 503 });
  }
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
