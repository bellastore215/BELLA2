const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function clean(value) {
  if (typeof value !== "string") return "";
  return value.trim();
}

export function validateRegistration(email, password, confirm) {
  const mail = clean(email);
  if (!EMAIL.test(mail)) return "صيغة البريد الإلكتروني غير صحيحة.";
  if (clean(password).length < 8) return "كلمة المرور يجب أن تكون 8 أحرف على الأقل.";
  if (password !== confirm) return "كلمتا المرور غير متطابقتين.";
  return "";
}

export function validateLogin(email, password) {
  const mail = clean(email);
  if (!EMAIL.test(mail)) return "صيغة البريد الإلكتروني غير صحيحة.";
  if (!clean(password)) return "أدخلي كلمة المرور.";
  return "";
}

export function authProviderOf(user) {
  const providers = user.providerData || [];
  if (providers.some((item) => item.providerId === "google.com")) return "google.com";
  return "password";
}

export function profileWrite(existing, user) {
  const incoming = {
    fullName: clean(user.displayName),
    email: clean(user.email),
    phoneNumber: clean(user.phoneNumber),
    photoURL: clean(user.photoURL),
    authProvider: authProviderOf(user)
  };
  if (!existing) {
    const data = {
      uid: user.uid,
      email: incoming.email,
      authProvider: incoming.authProvider,
      createdAt: "SERVER",
      updatedAt: "SERVER"
    };
    for (const key of ["fullName", "phoneNumber", "photoURL"]) {
      if (incoming[key]) data[key] = incoming[key];
    }
    return data;
  }
  const data = { updatedAt: "SERVER" };
  for (const key of ["fullName", "email", "phoneNumber", "photoURL", "authProvider"]) {
    if (incoming[key]) data[key] = incoming[key];
  }
  return data;
}

export function profilePatch(fullName, phoneNumber) {
  const data = { updatedAt: "SERVER" };
  const name = clean(fullName);
  const phone = clean(phoneNumber);
  if (name) data.fullName = name;
  if (phone) data.phoneNumber = phone;
  return data;
}
