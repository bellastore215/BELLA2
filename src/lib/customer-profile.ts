// Firestore document: customers/{uid}
// uid, fullName, email, createdAt, lastLoginAt, provider

export const customersCollection = "customers";

export const customerFieldNames = ["uid", "fullName", "email", "createdAt", "lastLoginAt", "provider"] as const;

export type CustomerField = (typeof customerFieldNames)[number];

export type CustomerProvider = "password";

export type CustomerProfile = {
  uid: string;
  fullName: string;
  email: string;
  provider: CustomerProvider;
};

export type CustomerDocument<T> = {
  uid: string;
  fullName: string;
  email: string;
  createdAt: T;
  lastLoginAt: T;
  provider: CustomerProvider;
};

export type AccountField = "fullName" | "email" | "password";

export type AccountErrors = Partial<Record<AccountField, string>>;

const nameMin = 2;
const nameMax = 80;
const emailMax = 120;
const passwordMin = 8;
const passwordMax = 128;

export function normalizeFullName(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function customerProfile(input: { uid: string; fullName: string; email: string }): CustomerProfile {
  return {
    uid: input.uid,
    fullName: normalizeFullName(input.fullName),
    email: normalizeEmail(input.email),
    provider: "password",
  };
}

export function buildCustomerCreate<T>(profile: CustomerProfile, timestamps: { createdAt: T; lastLoginAt: T }): CustomerDocument<T> {
  return {
    uid: profile.uid,
    fullName: profile.fullName,
    email: profile.email,
    createdAt: timestamps.createdAt,
    lastLoginAt: timestamps.lastLoginAt,
    provider: profile.provider,
  };
}

export function buildLastLoginUpdate<T>(lastLoginAt: T): { lastLoginAt: T } {
  return { lastLoginAt };
}

function validateFullName(value: string, errors: AccountErrors) {
  const fullName = normalizeFullName(value);
  if (fullName.length < nameMin || fullName.length > nameMax) errors.fullName = "الاسم الكامل مطلوب.";
  return fullName;
}

function validateEmail(value: string, errors: AccountErrors) {
  const email = normalizeEmail(value);
  if (email.length === 0 || email.length > emailMax || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = "البريد الإلكتروني غير صالح.";
  }
  return email;
}

function validatePassword(value: string, errors: AccountErrors) {
  if (value.length < passwordMin || value.length > passwordMax) errors.password = "كلمة المرور ٨ أحرف على الأقل.";
  return value;
}

export function registrationErrors(input: { fullName: string; email: string; password: string }): {
  errors: AccountErrors;
  value?: { fullName: string; email: string; password: string };
} {
  const errors: AccountErrors = {};
  const fullName = validateFullName(input.fullName, errors);
  const email = validateEmail(input.email, errors);
  const password = validatePassword(input.password, errors);
  if (Object.keys(errors).length > 0) return { errors };
  return { errors, value: { fullName, email, password } };
}

export function signInErrors(input: { email: string; password: string }): {
  errors: AccountErrors;
  value?: { email: string; password: string };
} {
  const errors: AccountErrors = {};
  const email = validateEmail(input.email, errors);
  const password = validatePassword(input.password, errors);
  if (Object.keys(errors).length > 0) return { errors };
  return { errors, value: { email, password } };
}
