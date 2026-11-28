import { getApps, initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  getAdditionalUserInfo,
  getAuth,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import {
  doc,
  getDoc,
  getFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyDsCvA6OETMeJ91uFcE9K-q_TQs4Y_fve4",
  authDomain: "perfume-w.firebaseapp.com",
  projectId: "perfume-w",
  storageBucket: "perfume-w.firebasestorage.app",
  messagingSenderId: "88812356673",
  appId: "1:88812356673:web:cbafba27a26baefb4132c0",
  measurementId: "G-RRPGC319YJ",
};

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
auth.languageCode = "ar";

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

export function watchAuth(callback) {
  return onAuthStateChanged(auth, callback);
}

export function currentUser() {
  return auth.currentUser;
}

export function authErrorMessage(error) {
  const code = error?.code || "";
  const messages = {
    "auth/invalid-email": "يرجى إدخال بريد إلكتروني صحيح.",
    "auth/missing-email": "يرجى إدخال البريد الإلكتروني.",
    "auth/missing-password": "يرجى إدخال كلمة المرور.",
    "auth/weak-password": "كلمة المرور قصيرة. استخدمي 6 أحرف على الأقل.",
    "auth/email-already-in-use": "هذا البريد مسجّل مسبقاً. يمكنك تسجيل الدخول.",
    "auth/invalid-credential": "البريد الإلكتروني أو كلمة المرور غير صحيحة.",
    "auth/user-not-found": "البريد الإلكتروني أو كلمة المرور غير صحيحة.",
    "auth/wrong-password": "البريد الإلكتروني أو كلمة المرور غير صحيحة.",
    "auth/popup-closed-by-user": "أُلغي تسجيل الدخول عبر Google.",
    "auth/cancelled-popup-request": "أُلغي تسجيل الدخول عبر Google.",
    "auth/popup-blocked": "المتصفح منع نافذة Google. اسمحي بالنوافذ المنبثقة ثم أعيدي المحاولة.",
    "auth/operation-not-allowed":
      "طريقة الدخول بالبريد وكلمة المرور غير مفعّلة في Firebase Console. من Authentication → Sign-in method فعّلي Email/Password، أو سجّلي الدخول عبر Google.",
    "auth/account-exists-with-different-credential": "هذا البريد مرتبط بطريقة دخول أخرى. استخدمي الطريقة التي سجّلتِ بها أولاً.",
    "auth/network-request-failed": "تعذّر الاتصال. تحققي من الشبكة ثم أعيدي المحاولة.",
    "auth/too-many-requests": "محاولات كثيرة. انتظري قليلاً ثم أعيدي المحاولة.",
    "auth/unauthorized-domain": "هذا العنوان غير مسموح به في Firebase Authentication.",
  };
  return messages[code] || "تعذّر إكمال العملية. حاولي مرة أخرى.";
}

function customerName(user, fullName) {
  const name = String(fullName || user.displayName || "عميل Weam").trim().slice(0, 80);
  return name || "عميل Weam";
}

async function saveCustomer(user, fullName) {
  const token = await user.getIdTokenResult(true);
  const provider = token.signInProvider;
  if (provider !== "password" && provider !== "google.com") {
    return { ok: false };
  }
  const email = String(token.claims.email || user.email || "").trim();
  const name = customerName(user, fullName);
  const ref = doc(db, "customers", user.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        fullName: name,
        email,
        phone: "",
        provider,
        createdAt: serverTimestamp(),
        lastLoginAt: serverTimestamp(),
      });
    } else {
      const patch = {
        fullName: name,
        email,
        provider,
        lastLoginAt: serverTimestamp(),
      };
      // Backfill phone so stricter rules accepting phone stay compatible.
      if (!Object.prototype.hasOwnProperty.call(snap.data() || {}, "phone")) {
        patch.phone = "";
      }
      await updateDoc(ref, patch);
    }
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export async function registerWithEmail({ fullName, email, password }) {
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  try {
    await updateProfile(cred.user, { displayName: fullName });
  } catch {
    /* الاسم يُحفظ في ملف الزبون حتى لو تعذّر تحديث ملف الدخول */
  }
  const saved = await saveCustomer(cred.user, fullName);
  return { user: cred.user, profileSaved: saved.ok };
}

export async function signInWithEmail({ email, password }) {
  const cred = await signInWithEmailAndPassword(auth, email, password);
  const saved = await saveCustomer(cred.user, cred.user.displayName);
  return { user: cred.user, profileSaved: saved.ok };
}

export async function signInWithGoogle() {
  const cred = await signInWithPopup(auth, googleProvider);
  const saved = await saveCustomer(cred.user, cred.user.displayName);
  return { user: cred.user, profileSaved: saved.ok, isNew: getAdditionalUserInfo(cred)?.isNewUser === true };
}

export async function requestPasswordReset(email) {
  await sendPasswordResetEmail(auth, email);
}

export async function signOutCustomer() {
  await signOut(auth);
}
