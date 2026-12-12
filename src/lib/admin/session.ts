"use client";

import { FirebaseError } from "firebase/app";
import {
  browserLocalPersistence,
  browserSessionPersistence,
  onAuthStateChanged,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { useSyncExternalStore } from "react";
import { staffMessage } from "@/lib/admin/data";
import {
  PASSWORD_RESET_SUCCESS,
  adminAuthMessage,
  adminLoginErrors,
  parseActiveStaff,
  passwordResetErrors,
  passwordResetFailure,
  type StaffProfile,
} from "@/lib/admin/domain";
import { getAdminAuth, getAdminDb, isFirebaseConfigured } from "@/lib/firebase";

export type AdminSession =
  | { status: "unknown" }
  | { status: "signed-out" }
  | { status: "unconfigured" }
  | { status: "denied"; email: string }
  | { status: "error"; message: string }
  | { status: "ready"; staff: StaffProfile };

const listeners = new Set<() => void>();
let snapshot: AdminSession = { status: "unknown" };
let started = false;
let fetchId = 0;

function emit() {
  for (const listener of listeners) listener();
}

function setSnapshot(next: AdminSession) {
  snapshot = next;
  emit();
}

async function sync(user: User | null) {
  const id = ++fetchId;
  if (!user) {
    setSnapshot({ status: "signed-out" });
    return;
  }
  try {
    const snap = await getDoc(doc(getAdminDb(), "admins", user.uid));
    if (id !== fetchId) return;
    const staff = snap.exists() ? parseActiveStaff(user.uid, snap.data()) : null;
    setSnapshot(staff ? { status: "ready", staff } : { status: "denied", email: user.email ?? "" });
  } catch (error) {
    if (id !== fetchId) return;
    setSnapshot({ status: "error", message: staffMessage(error) });
  }
}

function ensure() {
  if (started || typeof window === "undefined") return;
  started = true;
  if (!isFirebaseConfigured()) {
    queueMicrotask(() => {
      if (snapshot.status === "unknown") setSnapshot({ status: "unconfigured" });
    });
    return;
  }
  onAuthStateChanged(getAdminAuth(), (user) => {
    void sync(user);
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  ensure();
  return () => listeners.delete(listener);
}

export function useAdminSession() {
  return useSyncExternalStore(subscribe, () => snapshot, () => ({ status: "unknown" }) as AdminSession);
}

export async function signInAdmin(input: { email: string; password: string; remember: boolean }): Promise<{ ok: true } | { ok: false; message: string }> {
  const parsed = adminLoginErrors(input.email, input.password);
  if (!parsed.value) return { ok: false, message: parsed.errors.email ?? parsed.errors.password ?? "بيانات الدخول غير مكتملة." };
  if (!isFirebaseConfigured()) return { ok: false, message: "إعداد Firebase غير موجود في هذه النسخة." };
  const auth = getAdminAuth();
  try {
    await setPersistence(auth, input.remember ? browserLocalPersistence : browserSessionPersistence);
    await signInWithEmailAndPassword(auth, parsed.value.email, parsed.value.password);
    return { ok: true };
  } catch (error) {
    const code = error instanceof FirebaseError ? error.code : "";
    return { ok: false, message: adminAuthMessage(code) };
  }
}

export async function sendAdminPasswordReset(email: string): Promise<{ ok: true; message: string } | { ok: false; message: string }> {
  const parsed = passwordResetErrors(email);
  if (!parsed.email) return { ok: false, message: parsed.error ?? "البريد الإلكتروني غير صالح." };
  if (!isFirebaseConfigured()) return { ok: false, message: "إعداد Firebase غير موجود في هذه النسخة." };
  try {
    await sendPasswordResetEmail(getAdminAuth(), parsed.email);
    return { ok: true, message: PASSWORD_RESET_SUCCESS };
  } catch (error) {
    const code = error instanceof FirebaseError ? error.code : "";
    return { ok: false, message: passwordResetFailure(code) };
  }
}

export async function signOutAdmin(): Promise<boolean> {
  try {
    if (isFirebaseConfigured()) await signOut(getAdminAuth());
    setSnapshot({ status: "signed-out" });
    return true;
  } catch {
    return false;
  }
}
