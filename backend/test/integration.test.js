import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

import app from "../src/app.js";
import User from "../src/models/User.js";

process.env.JWT_SECRET = "integration-test-secret-that-is-at-least-32-characters";

let mongo;
let server;
let baseUrl;

before(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri("auth-integration"));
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
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

const requestJson = async (path, method = "GET", body, token) => {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body ? { "content-type": "application/json" } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  return {
    status: response.status,
    body: await response.json(),
  };
};

test("a new account can log in and update its email without verification", async () => {
  const registration = await requestJson("/auth/register", "POST", {
    name: "Usuario Integración",
    email: "integration@example.test",
    password: "InitialPassword123!",
  });

  assert.equal(registration.status, 201);
  assert.equal(registration.body.success, true);
  assert.equal(registration.body.user.email, "integration@example.test");
  assert.equal("isEmailVerified" in registration.body.user, false);

  const login = await requestJson("/auth/login", "POST", {
    email: "integration@example.test",
    password: "InitialPassword123!",
  });

  assert.equal(login.status, 200);
  assert.equal(login.body.success, true);
  assert.equal(login.body.user.email, "integration@example.test");

  const profileUpdate = await requestJson(
    "/users/profile",
    "PATCH",
    { email: "updated@example.test" },
    login.body.token
  );
  assert.equal(profileUpdate.status, 200);
  assert.equal(profileUpdate.body.user.email, "updated@example.test");

  const updatedProfile = await requestJson(
    "/users/profile",
    "GET",
    undefined,
    login.body.token
  );
  assert.equal(updatedProfile.status, 200);
  assert.equal(updatedProfile.body.user.email, "updated@example.test");
});

test("an existing account marked unverified can still log in", async () => {
  const password = await bcrypt.hash("LegacyPassword123!", 12);
  await User.collection.insertOne({
    name: "Usuario Anterior",
    email: "legacy@example.test",
    password,
    role: "user",
    isActive: true,
    failedLoginAttempts: 0,
    lockUntil: null,
    isEmailVerified: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  const login = await requestJson("/auth/login", "POST", {
    email: "legacy@example.test",
    password: "LegacyPassword123!",
  });

  assert.equal(login.status, 200);
  assert.equal(login.body.success, true);
  assert.equal(login.body.user.email, "legacy@example.test");
});
