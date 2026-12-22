import assert from "node:assert/strict";
import { test } from "node:test";
import { NextRequest } from "next/server.js";
import { DELETE, GET, POST } from "../src/app/api/echoa/[...path]/route.ts";

function configureApiUrl(t) {
  const previous = process.env.ECHOA_API_URL;
  process.env.ECHOA_API_URL = "http://127.0.0.1:5068";
  t.after(() => {
    if (previous === undefined) delete process.env.ECHOA_API_URL;
    else process.env.ECHOA_API_URL = previous;
  });
}

function clearApiUrl(t) {
  const previous = process.env.ECHOA_API_URL;
  delete process.env.ECHOA_API_URL;
  t.after(() => {
    if (previous === undefined) delete process.env.ECHOA_API_URL;
    else process.env.ECHOA_API_URL = previous;
  });
}

test("GET data export overrides a permissive upstream cache directive", async (t) => {
  configureApiUrl(t);
  const fetch = t.mock.method(globalThis, "fetch", async () => new Response("{}", {
    status: 200,
    headers: { "content-type": "application/json", "cache-control": "public, max-age=3600" },
  }));
  const request = new NextRequest("http://localhost/api/echoa/me/export?format=json", {
    headers: { cookie: "echoa.auth=session; theme=dark" },
  });

  const response = await GET(request, { params: Promise.resolve({ path: ["me", "export"] }) });

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  const [destination, options] = fetch.mock.calls[0].arguments;
  assert.equal(destination.href, "http://127.0.0.1:5068/api/v1/me/export?format=json");
  assert.equal(options.headers.get("cookie"), "echoa.auth=session");
});

test("DELETE current account is allowlisted and forwards CSRF, auth cookie, and body", async (t) => {
  configureApiUrl(t);
  const fetch = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 204 }));
  const request = new NextRequest("http://localhost/api/echoa/me", {
    method: "DELETE",
    headers: {
      cookie: "echoa.auth=session; .AspNetCore.Antiforgery.csrf=cookie-token; theme=dark",
      "content-type": "application/json",
      "X-CSRF-TOKEN": "csrf-test-token",
    },
    body: JSON.stringify({ password: "synthetic-test-password" }),
  });

  const response = await DELETE(request, { params: Promise.resolve({ path: ["me"] }) });

  assert.equal(response.status, 204);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  const [destination, options] = fetch.mock.calls[0].arguments;
  assert.equal(destination.href, "http://127.0.0.1:5068/api/v1/me");
  assert.equal(options.method, "DELETE");
  assert.equal(options.headers.get("cookie"), "echoa.auth=session; .AspNetCore.Antiforgery.csrf=cookie-token");
  assert.equal(options.headers.get("X-CSRF-TOKEN"), "csrf-test-token");
  assert.equal(options.headers.get("content-type"), "application/json");
  assert.equal(new TextDecoder().decode(options.body), JSON.stringify({ password: "synthetic-test-password" }));
});

test("unapproved DELETE routes remain blocked before reaching the API", async (t) => {
  configureApiUrl(t);
  const fetch = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 204 }));
  const request = new NextRequest("http://localhost/api/echoa/dashboard", { method: "DELETE" });

  const response = await DELETE(request, { params: Promise.resolve({ path: ["dashboard"] }) });

  assert.equal(response.status, 404);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(fetch.mock.callCount(), 0);
});

test("missing API configuration returns a private no-store error without calling fetch", async (t) => {
  clearApiUrl(t);
  const fetch = t.mock.method(globalThis, "fetch", async () => new Response(null));
  const request = new NextRequest("http://localhost/api/echoa/me");

  const response = await GET(request, { params: Promise.resolve({ path: ["me"] }) });

  assert.equal(response.status, 503);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(await response.json(), { error: "api_not_configured" });
  assert.equal(fetch.mock.callCount(), 0);
});

test("upstream failure returns a private no-store error", async (t) => {
  configureApiUrl(t);
  const fetch = t.mock.method(globalThis, "fetch", async () => {
    throw new Error("synthetic upstream failure");
  });
  const request = new NextRequest("http://localhost/api/echoa/me");

  const response = await GET(request, { params: Promise.resolve({ path: ["me"] }) });

  assert.equal(response.status, 503);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(await response.json(), { error: "api_unavailable" });
  assert.equal(fetch.mock.callCount(), 1);
});

test("hosted email confirmation reaches only the configured API and is never cached", async (t) => {
  configureApiUrl(t);
  const upstream = t.mock.method(globalThis, "fetch", async () => new Response("Confirmado", { status: 200 }));
  const request = new NextRequest("https://echoa.example/api/echoa/auth/confirmEmail?userId=learner&code=synthetic-code");
  const response = await GET(request, { params: Promise.resolve({ path: ["auth", "confirmEmail"] }) });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(response.headers.get("referrer-policy"), "no-referrer");
  const [target, options] = upstream.mock.calls[0].arguments;
  assert.equal(target.href, "http://127.0.0.1:5068/api/v1/auth/confirmEmail?userId=learner&code=synthetic-code");
  assert.equal(options.redirect, "manual");
});

test("the preview gateway uses only the server secret and does not send it to an HTTP API", async (t) => {
  configureApiUrl(t);
  const oldSecret = process.env.ECHOA_GATEWAY_SECRET;
  process.env.ECHOA_GATEWAY_SECRET = "synthetic-server-only-value-for-test";
  t.after(() => {
    if (oldSecret === undefined) delete process.env.ECHOA_GATEWAY_SECRET;
    else process.env.ECHOA_GATEWAY_SECRET = oldSecret;
  });
  const upstream = t.mock.method(globalThis, "fetch", async () => new Response("{}", { status: 200 }));
  const request = new NextRequest("https://echoa.example/api/echoa/auth/csrf", {
    headers: { "X-Echoa-Gateway": "not-trusted-client-input" },
  });
  const context = { params: Promise.resolve({ path: ["auth", "csrf"] }) };
  assert.equal((await GET(request, context)).status, 503);
  assert.equal(upstream.mock.callCount(), 0);
  process.env.ECHOA_API_URL = "https://echoa-api.example";
  assert.equal((await GET(request, context)).status, 200);
  const [, options] = upstream.mock.calls[0].arguments;
  assert.equal(options.headers.get("X-Echoa-Gateway"), "synthetic-server-only-value-for-test");
});

test("the gateway forwards a validated client IP with priority and discards spoofed/invalid headers", async (t) => {
  const oldUrl = process.env.ECHOA_API_URL;
  const oldSecret = process.env.ECHOA_GATEWAY_SECRET;
  process.env.ECHOA_API_URL = "https://echoa-api.example";
  process.env.ECHOA_GATEWAY_SECRET = "synthetic-server-only-value-for-test";
  t.after(() => {
    if (oldUrl === undefined) delete process.env.ECHOA_API_URL;
    else process.env.ECHOA_API_URL = oldUrl;
    if (oldSecret === undefined) delete process.env.ECHOA_GATEWAY_SECRET;
    else process.env.ECHOA_GATEWAY_SECRET = oldSecret;
  });

  const upstream = t.mock.method(globalThis, "fetch", async () => new Response("{}", { status: 200 }));
  const context = { params: Promise.resolve({ path: ["auth", "csrf"] }) };

  // Prefers x-vercel-forwarded-for and discards client-supplied X-Echoa-Client-IP.
  const vercelRequest = new NextRequest("https://echoa.example/api/echoa/auth/csrf", {
    headers: {
      "X-Echoa-Client-IP": "192.0.2.99",
      "x-vercel-forwarded-for": "198.51.100.10",
      "x-forwarded-for": "203.0.113.5, 203.0.113.6",
      "x-real-ip": "203.0.113.7",
    },
  });
  assert.equal((await GET(vercelRequest, context)).status, 200);
  assert.equal(upstream.mock.calls[0].arguments[1].headers.get("X-Echoa-Client-IP"), "198.51.100.10");

  // Falls back to the first valid IP in x-forwarded-for, skipping garbage.
  const xffRequest = new NextRequest("https://echoa.example/api/echoa/auth/csrf", {
    headers: {
      "X-Echoa-Client-IP": "192.0.2.99",
      "x-forwarded-for": "not-an-ip, 203.0.113.5, 203.0.113.6",
      "x-real-ip": "203.0.113.7",
    },
  });
  assert.equal((await GET(xffRequest, context)).status, 200);
  assert.equal(upstream.mock.calls[1].arguments[1].headers.get("X-Echoa-Client-IP"), "203.0.113.5");

  // Falls back to x-real-ip when forwarded lists contain only invalid values.
  const realIpRequest = new NextRequest("https://echoa.example/api/echoa/auth/csrf", {
    headers: {
      "x-vercel-forwarded-for": "garbage",
      "x-forwarded-for": "also-invalid",
      "x-real-ip": "2001:db8::42",
    },
  });
  assert.equal((await GET(realIpRequest, context)).status, 200);
  assert.equal(upstream.mock.calls[2].arguments[1].headers.get("X-Echoa-Client-IP"), "2001:db8::42");

  // Omits X-Echoa-Client-IP when no valid IP is available.
  const invalidOnlyRequest = new NextRequest("https://echoa.example/api/echoa/auth/csrf", {
    headers: {
      "X-Echoa-Client-IP": "192.0.2.99",
      "x-forwarded-for": "invalid;drop-table",
    },
  });
  assert.equal((await GET(invalidOnlyRequest, context)).status, 200);
  assert.equal(upstream.mock.calls[3].arguments[1].headers.get("X-Echoa-Client-IP"), null);

  // Never forwards X-Echoa-Client-IP when gateway secret is not configured.
  delete process.env.ECHOA_GATEWAY_SECRET;
  const noGatewayRequest = new NextRequest("https://echoa.example/api/echoa/auth/csrf", {
    headers: {
      "X-Echoa-Client-IP": "192.0.2.99",
      "x-vercel-forwarded-for": "198.51.100.10",
    },
  });
  assert.equal((await GET(noGatewayRequest, context)).status, 200);
  assert.equal(upstream.mock.calls[4].arguments[1].headers.get("X-Echoa-Client-IP"), null);
});

test("Rastro and YouTube song routes are allowlisted only with their own methods", async (t) => {
  configureApiUrl(t);
  const fetch = t.mock.method(globalThis, "fetch", async () => new Response("{}", { status: 200 }));
  const send = (handler, method, path) => handler(
    new NextRequest(`http://localhost/api/echoa/${path}`, method === "GET" ? {} : { method, body: "{}" }),
    { params: Promise.resolve({ path: path.split("/") }) });

  assert.equal((await send(GET, "GET", "rastro/status")).status, 200);
  assert.equal((await send(POST, "POST", "rastro/sync")).status, 200);
  assert.equal((await send(POST, "POST", "music/youtube/sessions")).status, 200);
  assert.equal(fetch.mock.callCount(), 3);
  assert.notEqual((await send(GET, "GET", "rastro/sync")).status, 200);
  assert.notEqual((await send(POST, "POST", "rastro/status")).status, 200);
  assert.equal(fetch.mock.callCount(), 3);
});
