import { firebaseConfig, firebaseReady } from "./firebase-config.js";
import { profilePatch, profileWrite, validateLogin, validateRegistration } from "./customer.js";

const statusEl = document.getElementById("account-status");
const guestEl = document.getElementById("account-guest");
const userEl = document.getElementById("account-user");
const helloEl = document.getElementById("hello");
const account = document.getElementById("account");

const ERRORS = {
  "auth/invalid-email": "صيغة البريد الإلكتروني غير صحيحة.",
  "auth/missing-password": "أدخلي كلمة المرور.",
  "auth/weak-password": "كلمة المرور يجب أن تكون 8 أحرف على الأقل.",
  "auth/email-already-in-use": "هذا البريد مسجّل مسبقاً. سجّلي الدخول بدل إنشاء حساب جديد.",
  "auth/invalid-credential": "البريد أو كلمة المرور غير صحيحة.",
  "auth/wrong-password": "البريد أو كلمة المرور غير صحيحة.",
  "auth/user-not-found": "لا يوجد حساب بهذا البريد.",
  "auth/popup-closed-by-user": "تم إلغاء تسجيل الدخول.",
  "auth/cancelled-popup-request": "تم إلغاء تسجيل الدخول.",
  "auth/account-exists-with-different-credential": "هذا البريد مرتبط بطريقة دخول أخرى. سجّلي الدخول بالطريقة الأولى. لن ندمج الحسابين تلقائياً.",
  "auth/network-request-failed": "تعذر الاتصال. تحققي من الإنترنت ثم أعيدي المحاولة.",
  "auth/too-many-requests": "محاولات كثيرة. انتظري قليلاً ثم أعيدي المحاولة.",
  "auth/unauthorized-domain": "هذا النطاق غير مسموح في Firebase Authentication."
};

function setStatus(message, kind) {
  if (!statusEl) return;
  statusEl.textContent = message || "";
  statusEl.className = kind || "";
}

function showGuest() {
  guestEl.hidden = false;
  userEl.hidden = true;
  helloEl.textContent = "";
}

function showUser(user) {
  guestEl.hidden = true;
  userEl.hidden = false;
  const name = user.displayName || user.email || "";
  helloEl.textContent = "أهلاً بك في متجر إسراء" + (name ? "، " + name : "");
  const form = document.getElementById("profile-form");
  if (form && document.activeElement && form.contains(document.activeElement)) return;
  form.elements.fullName.value = user.displayName || form.elements.fullName.value || "";
  form.elements.phoneNumber.value = user.phoneNumber || form.elements.phoneNumber.value || "";
}

function openAccount(event) {
  if (event) event.preventDefault();
  account.hidden = false;
}

document.getElementById("open-account").onclick = openAccount;
document.getElementById("close-account").onclick = () => { account.hidden = true; };
account.onclick = (event) => { if (event.target.id === "account") account.hidden = true; };
if (location.hash === "#account") openAccount();

function explain(error) {
  const code = error && error.code;
  return ERRORS[code] || "تعذر إكمال العملية. حاولي مرة أخرى.";
}

function withServerTime(data, serverTimestamp) {
  const next = { ...data };
  if (next.createdAt === "SERVER") next.createdAt = serverTimestamp();
  if (next.updatedAt === "SERVER") next.updatedAt = serverTimestamp();
  return next;
}

if (!firebaseReady) {
  setStatus("التسجيل ينتظر مفاتيح الويب الناقصة: apiKey و appId و messagingSenderId.", "bad");
  showGuest();
  const blocked = (event) => {
    event.preventDefault();
    setStatus("التسجيل ينتظر مفاتيح الويب الناقصة: apiKey و appId و messagingSenderId.", "bad");
  };
  document.getElementById("login-form").onsubmit = blocked;
  document.getElementById("register-form").onsubmit = blocked;
  document.getElementById("forgot").onclick = blocked;
  document.getElementById("google-btn").onclick = blocked;
  document.getElementById("profile-form").onsubmit = blocked;
  document.getElementById("sign-out").onclick = blocked;
} else {
  const [{ initializeApp }, authMod, storeMod] = await Promise.all([
    import("https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js"),
    import("https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js"),
    import("https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js")
  ]);
  const {
    getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signInWithRedirect,
    getRedirectResult, signOut, createUserWithEmailAndPassword, signInWithEmailAndPassword,
    sendPasswordResetEmail
  } = authMod;
  const { getFirestore, doc, getDoc, setDoc, serverTimestamp } = storeMod;

  const app = initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db = getFirestore(app);
  const google = new GoogleAuthProvider();
  google.setCustomParameters({ prompt: "select_account" });
  let ready = false;
  let signingOut = false;

  async function ensureCustomer(user) {
    const ref = doc(db, "customers", user.uid);
    const snap = await getDoc(ref);
    const data = withServerTime(profileWrite(snap.exists() ? snap.data() : null, user), serverTimestamp);
    await setDoc(ref, data, { merge: snap.exists() });
  }

  try {
    const redirected = await getRedirectResult(auth);
    if (redirected && redirected.user) await ensureCustomer(redirected.user);
  } catch (error) {
    if (error && error.code !== "auth/popup-closed-by-user") setStatus(explain(error), "bad");
  }

  onAuthStateChanged(auth, async (user) => {
    window.IsraaAuthUser = user || null;
    ready = true;
    if (!user) {
      showGuest();
      if (signingOut) {
        signingOut = false;
        setStatus("تم تسجيل الخروج.", "ok");
      } else if (ready) setStatus("");
      ready = true;
      return;
    }
    ready = true;
    showUser(user);
    setStatus("أهلاً بك في متجر إسراء", "ok");
    try {
      await ensureCustomer(user);
      const snap = await getDoc(doc(db, "customers", user.uid));
      const profile = snap.data() || {};
      const form = document.getElementById("profile-form");
      if (profile.fullName) form.elements.fullName.value = profile.fullName;
      if (profile.phoneNumber) form.elements.phoneNumber.value = profile.phoneNumber;
    } catch (error) {
      setStatus("تم الدخول، وتعذر حفظ ملف الزبون حالياً.", "bad");
    }
  });

  document.getElementById("register-form").onsubmit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const email = form.elements.email.value;
    const password = form.elements.password.value;
    const confirm = form.elements.confirm.value;
    const problem = validateRegistration(email, password, confirm);
    if (problem) {
      setStatus(problem, "bad");
      return;
    }
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await ensureCustomer(cred.user);
      form.reset();
      setStatus("تم إنشاء حسابك بنجاح", "ok");
    } catch (error) {
      setStatus(explain(error), "bad");
    }
  };

  document.getElementById("login-form").onsubmit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const email = form.elements.email.value;
    const password = form.elements.password.value;
    const problem = validateLogin(email, password);
    if (problem) {
      setStatus(problem, "bad");
      return;
    }
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      setStatus("أهلاً بك في متجر إسراء", "ok");
    } catch (error) {
      setStatus(explain(error), "bad");
    }
  };

  document.getElementById("forgot").onclick = async () => {
    const email = document.querySelector("#login-form [name=email]").value;
    const problem = validateLogin(email, "placeholder");
    if (problem && problem.includes("البريد")) {
      setStatus(problem, "bad");
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setStatus("أرسلنا رابط استعادة كلمة المرور إلى بريدك.", "ok");
    } catch (error) {
      setStatus(explain(error), "bad");
    }
  };

  document.getElementById("google-btn").onclick = async () => {
    try {
      const cred = await signInWithPopup(auth, google);
      await ensureCustomer(cred.user);
      setStatus("أهلاً بك في متجر إسراء", "ok");
    } catch (error) {
      if (error && (error.code === "auth/popup-closed-by-user" || error.code === "auth/cancelled-popup-request")) {
        setStatus("تم إلغاء تسجيل الدخول.", "bad");
        return;
      }
      if (error && error.code === "auth/popup-blocked") {
        setStatus("المتصفح منع النافذة. جاري التحويل إلى Google.", "ok");
        try {
          await signInWithRedirect(auth, google);
        } catch (redirectError) {
          setStatus(explain(redirectError), "bad");
        }
        return;
      }
      setStatus(explain(error), "bad");
    }
  };

  document.getElementById("profile-form").onsubmit = async (event) => {
    event.preventDefault();
    const user = auth.currentUser;
    if (!user) return;
    const form = event.currentTarget;
    const data = withServerTime(profilePatch(form.elements.fullName.value, form.elements.phoneNumber.value), serverTimestamp);
    if (!data.fullName && !data.phoneNumber) {
      setStatus("أضيفي اسماً أو هاتفاً للحفظ.", "bad");
      return;
    }
    try {
      await setDoc(doc(db, "customers", user.uid), data, { merge: true });
      setStatus("تم حفظ بياناتك.", "ok");
    } catch (error) {
      setStatus("تعذر حفظ البيانات.", "bad");
    }
  };

  document.getElementById("sign-out").onclick = async () => {
    signingOut = true;
    document.getElementById("profile-form").reset();
    await signOut(auth);
  };
}
