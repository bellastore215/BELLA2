"use client";

import { onAuthStateChanged } from "firebase/auth";
import { useSyncExternalStore } from "react";
import { readCustomer, registerWithPassword, signInWithPassword, signOutAccount, type CustomerResult, type CustomerView } from "@/lib/customers";
import { getFirebaseAuth, isFirebaseConfigured } from "@/lib/firebase";

export type SessionSnapshot =
  | { status: "unknown" }
  | { status: "signed-out" }
  | { status: "signed-in"; uid: string; email: string; customer: CustomerView | null; profileError: string | null };

const unknownSnapshot: SessionSnapshot = { status: "unknown" };
const signedOutSnapshot: SessionSnapshot = { status: "signed-out" };

let snapshot: SessionSnapshot = unknownSnapshot;
let writes = 0;
let fetchId = 0;
let started = false;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function setSnapshot(next: SessionSnapshot) {
  snapshot = next;
  emit();
}

function remember(customer: CustomerView) {
  fetchId += 1;
  setSnapshot({
    status: "signed-in",
    uid: customer.uid,
    email: customer.email,
    customer,
    profileError: null,
  });
}

async function syncUser(uid: string | null, email: string) {
  const id = ++fetchId;
  if (!uid) {
    setSnapshot(signedOutSnapshot);
    return;
  }
  const kept = snapshot.status === "signed-in" && snapshot.uid === uid ? snapshot.customer : null;
  setSnapshot({ status: "signed-in", uid, email, customer: kept, profileError: null });
  try {
    const customer = await readCustomer(uid);
    if (id !== fetchId) return;
    if (!customer) {
      if (writes > 0) return;
      setSnapshot({ status: "signed-in", uid, email, customer: kept, profileError: kept ? null : "تعذّر قراءة بيانات الحساب." });
      return;
    }
    setSnapshot({ status: "signed-in", uid, email: customer.email, customer, profileError: null });
  } catch {
    if (id !== fetchId || writes > 0) return;
    setSnapshot({ status: "signed-in", uid, email, customer: kept, profileError: kept ? null : "تعذّر قراءة بيانات الحساب." });
  }
}

function ensureAuth() {
  if (started || typeof window === "undefined") return;
  started = true;
  if (!isFirebaseConfigured()) {
    queueMicrotask(() => {
      if (snapshot.status === "unknown") setSnapshot(signedOutSnapshot);
    });
    return;
  }
  onAuthStateChanged(getFirebaseAuth(), (user) => {
    void syncUser(user?.uid ?? null, user?.email ?? "");
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  ensureAuth();
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return snapshot;
}

function getServerSnapshot() {
  return unknownSnapshot;
}

export function useCustomerSession() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

async function runWrite(action: () => Promise<CustomerResult>): Promise<CustomerResult> {
  writes += 1;
  try {
    const result = await action();
    if (result.ok) remember(result.customer);
    return result;
  } finally {
    writes -= 1;
  }
}

export function registerCustomer(input: { fullName: string; phoneNumber: string; email: string; password: string }) {
  return runWrite(() => registerWithPassword(input));
}

export function signInCustomer(input: { email: string; password: string }) {
  return runWrite(() => signInWithPassword(input));
}

export async function signOutCustomer(): Promise<boolean> {
  try {
    await signOutAccount();
    setSnapshot(signedOutSnapshot);
    return true;
  } catch {
    return false;
  }
}
