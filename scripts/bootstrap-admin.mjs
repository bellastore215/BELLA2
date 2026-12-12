import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

const require = createRequire(pathToFileURL(path.resolve("functions/package.json")));
const admin = require("firebase-admin");

function arg(name) {
  const index = process.argv.indexOf(name);
  return index === -1 ? "" : process.argv[index + 1] ?? "";
}

const email = arg("--email").trim().toLowerCase();
const project = arg("--project") || "bella-perfum-fd0c0";
if (!email.includes("@")) {
  console.error("Usage: node scripts/bootstrap-admin.mjs --email admin@example.com [--project bella-perfum-fd0c0]");
  process.exit(1);
}

admin.initializeApp({ credential: admin.credential.applicationDefault(), projectId: project });

try {
  const user = await admin.auth().getUserByEmail(email);
  const ref = admin.firestore().doc(`admins/${user.uid}`);
  const existing = await ref.get();
  await ref.set({
    uid: user.uid,
    email: user.email ?? email,
    displayName: user.displayName || email,
    role: "super_admin",
    active: true,
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    updatedBy: "bootstrap",
    createdAt: existing.exists && existing.get("createdAt") ? existing.get("createdAt") : admin.firestore.FieldValue.serverTimestamp(),
  }, { merge: true });
  await admin.auth().setCustomUserClaims(user.uid, { admin: true, role: "super_admin" });
  console.log(`Super admin ready for ${email} (${user.uid}). Sign in again so the token refreshes.`);
} catch (error) {
  console.error("Bootstrap failed. Use Application Default Credentials or GOOGLE_APPLICATION_CREDENTIALS. Do not commit the key.");
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
