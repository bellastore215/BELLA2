import { FirebaseError } from "firebase/app";
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { doc, getDoc, serverTimestamp, setDoc, Timestamp, updateDoc } from "firebase/firestore";
import {
  buildCustomerCreate,
  buildLastLoginUpdate,
  customerProfile,
  customersCollection,
  registrationErrors,
  signInErrors,
  type AccountErrors,
  type CustomerProfile,
} from "@/lib/customer-profile";
import { getFirebaseAuth, getFirebaseDb, isFirebaseConfigured } from "@/lib/firebase";

export type CustomerView = CustomerProfile & {
  createdAt: string | null;
  lastLoginAt: string | null;
};

export type CustomerResult =
  | { ok: true; customer: CustomerView }
  | { ok: false; errors: AccountErrors; form?: string };

const missingConfig = "تعذّر حفظ الحساب. إعداد Firebase غير موجود في هذه النسخة.";

function customerDocument(uid: string) {
  return doc(getFirebaseDb(), customersCollection, uid);
}

function messageFor(error: unknown): string {
  const code = error instanceof FirebaseError ? error.code : "";
  if (code === "auth/email-already-in-use") return "هذا البريد مسجّل. سجّلي الدخول.";
  if (code === "auth/invalid-email") return "البريد الإلكتروني غير صالح.";
  if (code === "auth/weak-password") return "كلمة المرور ضعيفة. استخدمي ٨ أحرف على الأقل.";
  if (code === "auth/invalid-credential" || code === "auth/user-not-found" || code === "auth/wrong-password") {
    return "البريد أو كلمة المرور غير صحيحة.";
  }
  if (code === "auth/too-many-requests") return "محاولات كثيرة. حاولي بعد قليل.";
  if (code === "auth/network-request-failed") return "تعذّر الاتصال. تحققي من الشبكة.";
  if (code === "auth/operation-not-allowed") return "تسجيل الدخول بالبريد غير مفعّل في Firebase.";
  if (code === "permission-denied") return "رُفض حفظ الحساب.";
  return "تعذّر حفظ الحساب. حاولي مرة أخرى.";
}

function viewFromStored(uid: string, data: Record<string, unknown>): CustomerView | null {
  if (data.uid !== uid || typeof data.fullName !== "string" || typeof data.email !== "string" || data.provider !== "password") {
    return null;
  }
  if (!(data.createdAt instanceof Timestamp) || !(data.lastLoginAt instanceof Timestamp)) return null;
  return {
    uid,
    fullName: data.fullName,
    email: data.email,
    provider: "password",
    createdAt: data.createdAt.toDate().toISOString(),
    lastLoginAt: data.lastLoginAt.toDate().toISOString(),
  };
}

export async function readCustomer(uid: string): Promise<CustomerView | null> {
  const snapshot = await getDoc(customerDocument(uid));
  if (!snapshot.exists()) return null;
  return viewFromStored(uid, snapshot.data());
}

function viewFromProfile(profile: CustomerProfile): CustomerView {
  return { ...profile, createdAt: null, lastLoginAt: null };
}

async function savedView(profile: CustomerProfile): Promise<CustomerView> {
  try {
    return (await readCustomer(profile.uid)) ?? viewFromProfile(profile);
  } catch {
    return viewFromProfile(profile);
  }
}

export async function registerWithPassword(input: { fullName: string; email: string; password: string }): Promise<CustomerResult> {
  const parsed = registrationErrors(input);
  if (!parsed.value) return { ok: false, errors: parsed.errors };
  if (!isFirebaseConfigured()) return { ok: false, errors: {}, form: missingConfig };

  const { fullName, email, password } = parsed.value;
  const auth = getFirebaseAuth();
  try {
    const credential = await createUserWithEmailAndPassword(auth, email, password);
    const profile = customerProfile({
      uid: credential.user.uid,
      fullName,
      email: credential.user.email ?? email,
    });
    try {
      await setDoc(customerDocument(profile.uid), buildCustomerCreate(profile, { createdAt: serverTimestamp(), lastLoginAt: serverTimestamp() }));
    } catch (error) {
      await credential.user.delete().catch(() => undefined);
      throw error;
    }
    return { ok: true, customer: await savedView(profile) };
  } catch (error) {
    return { ok: false, errors: {}, form: messageFor(error) };
  }
}

export async function signInWithPassword(input: { email: string; password: string }): Promise<CustomerResult> {
  const parsed = signInErrors(input);
  if (!parsed.value) return { ok: false, errors: parsed.errors };
  if (!isFirebaseConfigured()) return { ok: false, errors: {}, form: missingConfig };

  const { email, password } = parsed.value;
  try {
    const credential = await signInWithEmailAndPassword(getFirebaseAuth(), email, password);
    const uid = credential.user.uid;
    const existing = await readCustomer(uid);
    if (!existing) {
      const profile = customerProfile({
        uid,
        fullName: "عميل بيلا",
        email: credential.user.email ?? email,
      });
      await setDoc(customerDocument(uid), buildCustomerCreate(profile, { createdAt: serverTimestamp(), lastLoginAt: serverTimestamp() }));
      return { ok: true, customer: await savedView(profile) };
    }
    await updateDoc(customerDocument(uid), buildLastLoginUpdate(serverTimestamp()));
    return { ok: true, customer: (await readCustomer(uid)) ?? { ...existing, lastLoginAt: new Date().toISOString() } };
  } catch (error) {
    return { ok: false, errors: {}, form: messageFor(error) };
  }
}

export async function signOutAccount(): Promise<void> {
  if (!isFirebaseConfigured()) return;
  await signOut(getFirebaseAuth());
}
