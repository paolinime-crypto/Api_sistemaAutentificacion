import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import app from "../src/app.js";

let server;
let baseUrl;

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;
});

after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

const requestJson = async (path, method = "GET", body) => {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: body ? { "content-type": "application/json" } : {},
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  return {
    status: response.status,
    body: await response.json(),
  };
};

test("health endpoint reports API status", async () => {
  const response = await requestJson("/health");

  assert.equal(response.status, 200);
  assert.equal(response.body.success, true);
});

test("trusts only the nearest proxy in production", {
  skip: process.env.NODE_ENV !== "production",
}, () => {
  assert.equal(app.get("trust proxy"), 1);
});

test("auth endpoints reject malformed input without a database", async () => {
  const cases = [
    ["/auth/register", "POST", {}],
    ["/auth/login", "POST", {}],
  ];

  for (const [path, method, body] of cases) {
    const response = await requestJson(path, method, body);

    assert.equal(response.status, 400, `${method} ${path}`);
    assert.equal(response.body.success, false);
  }
});

test("email verification and password recovery endpoints are unavailable", async () => {
  const paths = [
    "/auth/verify-email",
    "/auth/resend-verification",
    "/password/forgot-password",
    "/password/reset-password",
  ];

  for (const path of paths) {
    const response = await requestJson(path, "POST", {});

    assert.equal(response.status, 404, `POST ${path}`);
    assert.equal(response.body.success, false);
  }
});

test("protected profile endpoint requires a token", async () => {
  const response = await requestJson("/users/profile");

  assert.equal(response.status, 401);
  assert.equal(response.body.success, false);
});

test("unknown API routes return a JSON 404", async () => {
  const response = await requestJson("/missing");

  assert.equal(response.status, 404);
  assert.equal(response.body.success, false);
});
