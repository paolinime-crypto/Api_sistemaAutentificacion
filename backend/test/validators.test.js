import assert from "node:assert/strict";
import { test } from "node:test";
import {
  avatarSchema,
  changePasswordSchema,
  profileUpdateSchema,
} from "../src/validators/auth.validator.js";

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
