import assert from "node:assert/strict";
import { test } from "node:test";
import {
  avatarSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  profileUpdateSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from "../src/validators/auth.validator.js";

test("email verification accepts a six-digit code only", () => {
  assert.equal(
    verifyEmailSchema.safeParse({
      email: "person@example.com",
      code: "123456",
    }).success,
    true
  );
  assert.equal(
    verifyEmailSchema.safeParse({
      email: "person@example.com",
      code: "12345x",
    }).success,
    false
  );
});

test("profile changes require at least one valid field", () => {
  assert.equal(profileUpdateSchema.safeParse({}).success, false);
  assert.deepEqual(
    profileUpdateSchema.safeParse({ email: "Person@Example.com" }).data,
    { email: "person@example.com" }
  );
});

test("avatar URLs are limited to HTTP(S) or null", () => {
  assert.equal(
    avatarSchema.safeParse({ avatarUrl: "https://example.com/avatar.png" })
      .success,
    true
  );
  assert.equal(avatarSchema.safeParse({ avatarUrl: null }).success, true);
  assert.equal(
    avatarSchema.safeParse({ avatarUrl: "ftp://example.com/avatar.png" })
      .success,
    false
  );
});

test("password changes require a different password of sufficient length", () => {
  assert.equal(
    changePasswordSchema.safeParse({
      currentPassword: "old-password",
      newPassword: "new-password",
    }).success,
    true
  );
  assert.equal(
    changePasswordSchema.safeParse({
      currentPassword: "same-password",
      newPassword: "same-password",
    }).success,
    false
  );
});

test("password reset requires a 64-character token and valid email", () => {
  assert.equal(
    forgotPasswordSchema.safeParse({ email: " Person@Example.com " }).data
      .email,
    "person@example.com"
  );
  assert.equal(
    resetPasswordSchema.safeParse({
      token: "a".repeat(64),
      newPassword: "new-password",
    }).success,
    true
  );
  assert.equal(
    resetPasswordSchema.safeParse({
      token: "invalid-token",
      newPassword: "new-password",
    }).success,
    false
  );
});
