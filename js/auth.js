(function () {
  var config = window.AtheerFirebaseConfig;
  var user = null;
  var known = false;
  var listeners = [];

  function emit() {
    listeners.forEach(function (fn) {
      fn(user);
    });
  }

  function providerOf(account) {
    var ids = ((account && account.providerData) || []).map(function (item) {
      return item.providerId;
    });
    if (ids.indexOf("google.com") !== -1) return "google.com";
    if (ids.indexOf("password") !== -1) return "password";
    return ids[0] || "password";
  }

  function ensureCustomer(account, extra) {
    if (!account || !window.firebase || !firebase.firestore) return Promise.resolve();
    extra = extra || {};
    var ref = firebase.firestore().collection("customers").doc(account.uid);
    return ref.get().then(function (snap) {
      var data = {
        uid: account.uid,
        displayName: extra.displayName != null ? extra.displayName : (account.displayName || ""),
        email: account.email || "",
        photoURL: account.photoURL || "",
        provider: extra.provider || providerOf(account),
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      };
      if (!snap.exists) data.createdAt = firebase.firestore.FieldValue.serverTimestamp();
      return ref.set(data, { merge: true });
    });
  }

  function validEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());
  }

  function mapError(error) {
    var code = (error && error.code) || "";
    var messages = {
      "auth/invalid-email": "البريد الإلكتروني غير صالح.",
      "auth/missing-email": "أدخلي البريد الإلكتروني.",
      "auth/user-not-found": "البريد أو كلمة المرور غير صحيحة.",
      "auth/wrong-password": "البريد أو كلمة المرور غير صحيحة.",
      "auth/invalid-credential": "البريد أو كلمة المرور غير صحيحة.",
      "auth/email-already-in-use": "هذا البريد مسجّل مسبقاً. سجّلي الدخول بدلاً من إنشاء حساب جديد.",
      "auth/weak-password": "كلمة المرور قصيرة. استخدمي 6 أحرف على الأقل.",
      "auth/network-request-failed": "تعذّر الاتصال. تحققي من الشبكة ثم حاولي مرة أخرى.",
      "auth/too-many-requests": "محاولات كثيرة. انتظري قليلاً ثم حاولي مرة أخرى.",
      "auth/popup-closed-by-user": "أُغلق تسجيل Google قبل اكتماله.",
      "auth/popup-blocked": "المتصفح منع نافذة Google. اسمحي بالنوافذ المنبثقة ثم حاولي مرة أخرى.",
      "auth/cancelled-popup-request": "أُلغي تسجيل Google.",
      "auth/operation-not-allowed": "طريقة الدخول هذه غير مفعّلة في المتجر بعد.",
      "auth/unauthorized-domain": "هذا العنوان غير مسموح به لتسجيل الدخول.",
      "auth/account-exists-with-different-credential": "هذا البريد مرتبط بطريقة دخول أخرى. استخدمي الطريقة التي سجّلتِ بها أولاً."
    };
    return messages[code] || "تعذّر إتمام العملية. حاولي مرة أخرى.";
  }

  if (config && window.firebase && !firebase.apps.length) {
    firebase.initializeApp({
      apiKey: config.apiKey,
      authDomain: config.authDomain,
      projectId: config.projectId,
      storageBucket: config.storageBucket,
      messagingSenderId: config.messagingSenderId,
      appId: config.appId
    });
    firebase.auth().setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(function () {});
    firebase.auth().onAuthStateChanged(function (next) {
      user = next || null;
      known = true;
      emit();
      if (user) ensureCustomer(user).catch(function () {});
    });
  }

  window.AtheerAuth = {
    ready: function () { return known; },
    current: function () { return user; },
    subscribe: function (fn) {
      listeners.push(fn);
      if (known) fn(user);
      return function () {
        listeners = listeners.filter(function (item) { return item !== fn; });
      };
    },
    message: function (error) {
      if (error && error.code === "local") return error.message;
      return mapError(error);
    },
    register: function (name, email, password) {
      var trimmedName = String(name || "").trim();
      var trimmedEmail = String(email || "").trim();
      if (trimmedName.length < 2) return Promise.reject({ code: "local", message: "أدخلي اسمك." });
      if (!validEmail(trimmedEmail)) return Promise.reject({ code: "local", message: "البريد الإلكتروني غير صالح." });
      if (String(password || "").length < 6) return Promise.reject({ code: "local", message: "كلمة المرور قصيرة. استخدمي 6 أحرف على الأقل." });
      return firebase.auth().createUserWithEmailAndPassword(trimmedEmail, password).then(function (result) {
        return result.user.updateProfile({ displayName: trimmedName }).then(function () {
          return ensureCustomer(result.user, { displayName: trimmedName, provider: "password" });
        }).then(function () {
          return result.user;
        });
      });
    },
    login: function (email, password) {
      var trimmedEmail = String(email || "").trim();
      if (!validEmail(trimmedEmail)) return Promise.reject({ code: "local", message: "البريد الإلكتروني غير صالح." });
      if (!password) return Promise.reject({ code: "local", message: "أدخلي كلمة المرور." });
      return firebase.auth().signInWithEmailAndPassword(trimmedEmail, password);
    },
    google: function () {
      var provider = new firebase.auth.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      return firebase.auth().signInWithPopup(provider);
    },
    logout: function () {
      return firebase.auth().signOut();
    }
  };
})();
