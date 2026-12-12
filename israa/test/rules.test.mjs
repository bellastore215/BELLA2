import { readFileSync } from "node:fs";
import { assertFails, assertSucceeds, initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { addDoc, collection, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where } from "firebase/firestore";

const testEnv = await initializeTestEnvironment({
  projectId: "israa-rules",
  firestore: { rules: readFileSync(new URL("../firestore.rules", import.meta.url), "utf8") }
});

function order(uid = null, patch = {}) {
  return {
    customerUid: uid,
    customerName: "ساره",
    customerPhone: "0599000000",
    city: "رام الله",
    customerAddress: "شارع الإرسال",
    payment: "cod",
    lines: [{ id: "miss-dior", brand: "Dior", name: "Miss Dior Chérie", ml: 30, qty: 1, unitPrice: 138 }],
    goodsTotal: 138,
    deliveryFee: 20,
    total: 158,
    status: "pending",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...patch
  };
}

const customer = testEnv.authenticatedContext("customer-1").firestore();
const other = testEnv.authenticatedContext("customer-2").firestore();
const admin = testEnv.authenticatedContext("admin-1").firestore();
const guest = testEnv.unauthenticatedContext().firestore();

await testEnv.withSecurityRulesDisabled(async (context) => {
  await setDoc(doc(context.firestore(), "admins", "admin-1"), { role: "owner" });
});

await assertSucceeds(setDoc(doc(customer, "customers", "customer-1"), {
  uid: "customer-1",
  email: "customer@example.com",
  authProvider: "password",
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp()
}));

await assertFails(setDoc(doc(customer, "customers", "customer-1"), {
  uid: "customer-1",
  email: "customer@example.com",
  authProvider: "password",
  admin: true,
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp()
}));

await assertFails(setDoc(doc(customer, "admins", "customer-1"), { role: "admin" }));
await assertFails(getDoc(doc(customer, "customers", "customer-2")));

const guestOrder = await assertSucceeds(addDoc(collection(guest, "orders"), order(null)));
await assertFails(addDoc(collection(guest, "orders"), order(null, {
  lines: [{ id: "miss-dior", brand: "Dior", name: "Miss Dior Chérie", ml: 30, qty: 1, unitPrice: 1 }],
  goodsTotal: 1,
  deliveryFee: 20,
  total: 21
})));
await assertFails(addDoc(collection(guest, "orders"), order(null, {
  lines: [{ id: "miss-dior", brand: "Dior", name: "Miss Dior Chérie", ml: 20, qty: 1, unitPrice: 96 }],
  goodsTotal: 96,
  deliveryFee: 20,
  total: 116
})));
await assertFails(addDoc(collection(guest, "orders"), order(null, { city: "غزة", deliveryFee: 0, total: 138 })));

const own = await assertSucceeds(addDoc(collection(customer, "orders"), order("customer-1")));
await assertFails(getDoc(doc(other, "orders", own.id)));
await assertSucceeds(getDoc(doc(customer, "orders", own.id)));
await assertFails(getDocs(collection(customer, "orders")));
await assertSucceeds(getDocs(query(collection(customer, "orders"), where("customerUid", "==", "customer-1"))));
await assertFails(updateDoc(doc(customer, "orders", own.id), { status: "confirmed", updatedAt: serverTimestamp() }));

await assertSucceeds(updateDoc(doc(admin, "orders", own.id), { status: "confirmed", updatedAt: serverTimestamp() }));
await assertFails(updateDoc(doc(admin, "orders", own.id), { status: "delivered", updatedAt: serverTimestamp() }));
await assertSucceeds(getDocs(collection(admin, "orders")));
await assertFails(getDoc(doc(guest, "orders", guestOrder.id)));

const heavy = order("customer-1", {
  lines: [
    { id: "miss-dior", brand: "Dior", name: "Miss Dior Chérie", ml: 30, qty: 1, unitPrice: 138 },
    { id: "miss-dior", brand: "Dior", name: "Miss Dior Chérie", ml: 40, qty: 1, unitPrice: 176 }
  ],
  goodsTotal: 314,
  deliveryFee: 0,
  total: 314
});
await assertSucceeds(addDoc(collection(customer, "orders"), heavy));

await testEnv.withSecurityRulesDisabled(async (context) => {
  await setDoc(doc(context.firestore(), "products", "miss-dior"), {
    id: "miss-dior",
    brand: "Dior",
    name: "Miss Dior Chérie",
    blurb: "ورد",
    image: "assets/miss-dior.jpg",
    active: true,
    deleted: false,
    prices: { "30": 130, "40": 170 }
  });
});

await assertFails(addDoc(collection(customer, "orders"), order("customer-1")));
await assertSucceeds(addDoc(collection(customer, "orders"), order("customer-1", {
  lines: [{ id: "miss-dior", brand: "Dior", name: "Miss Dior Chérie", ml: 30, qty: 1, unitPrice: 130 }],
  goodsTotal: 130,
  deliveryFee: 20,
  total: 150
})));
await assertFails(setDoc(doc(customer, "products", "rose"), {
  id: "rose",
  brand: "Israa",
  name: "Rose",
  blurb: "ورد",
  image: "",
  active: true,
  deleted: false,
  prices: { "50": 120 },
  updatedAt: serverTimestamp()
}));

await testEnv.cleanup();
console.log("rules ok");
