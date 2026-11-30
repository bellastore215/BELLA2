import assert from "node:assert/strict";
import test from "node:test";
import {
  buildCustomerCreate,
  buildLastLoginUpdate,
  customerFieldNames,
  customerProfile,
  registrationErrors,
  signInErrors,
} from "./customer-profile.ts";

test("customer create document matches customers/{uid}", () => {
  const profile = customerProfile({
    uid: "firebase-user-id",
    fullName: "  اسم   العميل  ",
    email: "Customer@Example.com",
  });
  const document = buildCustomerCreate(profile, { createdAt: "Timestamp", lastLoginAt: "Timestamp" });

  assert.deepEqual(Object.keys(document), [...customerFieldNames]);
  assert.deepEqual(document, {
    uid: "firebase-user-id",
    fullName: "اسم العميل",
    email: "customer@example.com",
    createdAt: "Timestamp",
    lastLoginAt: "Timestamp",
    provider: "password",
  });
});

test("login update writes lastLoginAt only", () => {
  assert.deepEqual(Object.keys(buildLastLoginUpdate("Timestamp")), ["lastLoginAt"]);
});

test("registration accepts a full name, email, and password", () => {
  const result = registrationErrors({
    fullName: "اسم العميل",
    email: "customer@example.com",
    password: "secret-pass",
  });
  assert.deepEqual(result.errors, {});
  assert.deepEqual(result.value, {
    fullName: "اسم العميل",
    email: "customer@example.com",
    password: "secret-pass",
  });
});

test("registration reports every invalid field", () => {
  const result = registrationErrors({ fullName: "ا", email: "not-an-email", password: "short" });
  assert.equal(result.value, undefined);
  assert.equal(result.errors.fullName, "الاسم الكامل مطلوب.");
  assert.equal(result.errors.email, "البريد الإلكتروني غير صالح.");
  assert.equal(result.errors.password, "كلمة المرور ٨ أحرف على الأقل.");
});

test("registration rejects a name longer than 80 characters", () => {
  const result = registrationErrors({
    fullName: "ا".repeat(81),
    email: "customer@example.com",
    password: "secret-pass",
  });
  assert.equal(result.errors.fullName, "الاسم الكامل مطلوب.");
});

test("sign-in checks email and password", () => {
  const valid = signInErrors({ email: "Customer@Example.com", password: "secret-pass" });
  assert.equal(valid.value?.email, "customer@example.com");
  const invalid = signInErrors({ email: "", password: "" });
  assert.ok(invalid.errors.email);
  assert.ok(invalid.errors.password);
});
