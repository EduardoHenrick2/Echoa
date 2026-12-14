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

test("GET data export is allowlisted and preserves the private no-store response", async (t) => {
  configureApiUrl(t);
  const fetch = t.mock.method(globalThis, "fetch", async () => new Response("{}", {
    status: 200,
    headers: { "content-type": "application/json", "cache-control": "private, no-store" },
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
  assert.equal(fetch.mock.callCount(), 0);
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

test("paused hosted auth returns a no-store error and no session or token", async (t) => {
  configureApiUrl(t);
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ error: "auth_not_enabled" }, { status: 503 }));
  const response = await GET(new NextRequest("https://echoa.example/api/echoa/auth/csrf"), {
    params: Promise.resolve({ path: ["auth", "csrf"] }),
  });

  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: "auth_not_enabled" });
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(response.headers.get("set-cookie"), null);
});

test("owner-only mode blocks public signup, confirmation and recovery before forwarding", async (t) => {
  t.mock.method(globalThis, "fetch", async () => assert.fail("Unexpected upstream call"));
  const before = [process.env.VERCEL_ENV, process.env.ECHOA_OWNER_LOGIN_ONLY];
  process.env.VERCEL_ENV = "production";
  process.env.ECHOA_OWNER_LOGIN_ONLY = "true";
  t.after(() => {
    for (const [i, key] of ["VERCEL_ENV", "ECHOA_OWNER_LOGIN_ONLY"].entries()) {
      if (before[i] === undefined) delete process.env[key];
      else process.env[key] = before[i];
    }
  });
  for (const action of ["register", "resendConfirmationEmail", "forgotPassword", "resetPassword", "confirmEmail", "refresh"]) {
    const method = action === "confirmEmail" ? "GET" : "POST";
    const req = new NextRequest("https://echoa-two.vercel.app/api/echoa/auth/" + action, { method });
    const res = await (method === "GET" ? GET : POST)(req, { params: Promise.resolve({ path: ["auth", action] }) });
    assert.equal(res.status, 404);
    assert.equal(res.headers.get("cache-control"), "no-store");
  }
});
