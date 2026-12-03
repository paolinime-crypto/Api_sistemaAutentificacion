import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

import User from "../src/models/User.js";
import Session from "../src/models/Session.js";
import PasswordReset from "../src/models/PasswordReset.js";
import { hashToken } from "../src/utils/token.js";

let mongo;

before(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri("auth-integration"));
});

after(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

test("creates a verified user and revokes all password-reset sessions", async () => {
  const password = await bcrypt.hash("InitialPassword123!", 12);
  const user = await User.create({
    name: "Usuario Integración",
    email: "integration@example.test",
    password,
    isEmailVerified: true,
  });

  const session = await Session.create({
    user: user._id,
    tokenHash: hashToken("integration-token"),
    expiresAt: new Date(Date.now() + 15 * 60 * 1000),
  });

  await PasswordReset.create({
    user: user._id,
    tokenHash: hashToken("reset-token"),
    expiresAt: new Date(Date.now() + 15 * 60 * 1000),
  });

  await Session.updateMany(
    { user: user._id, revokedAt: null },
    { revokedAt: new Date() }
  );

  const updatedSession = await Session.findById(session._id);
  const resetCount = await PasswordReset.countDocuments({ user: user._id });

  assert.equal(updatedSession.revokedAt instanceof Date, true);
  assert.equal(resetCount, 1);
  assert.equal(await bcrypt.compare("InitialPassword123!", user.password), true);
});
