const KEY = "israa-perfume-cart";
const catalog = window.IsraaCatalog;
let cart = [];
try { cart = JSON.parse(localStorage.getItem(KEY) || "[]").filter((l) => catalog.unitPrice(l.id, l.ml) != null); } catch { cart = []; }

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[ch]));
}

const money = (n) => catalog.money(n);
const oldPrice = (n) => Math.round(Number(n) * 1.2 * 100) / 100;
const product = (id) => catalog.productView(id);
const unitPrice = (id, ml) => catalog.unitPrice(id, ml);
const goodsTotal = () => cart.reduce((s, l) => s + unitPrice(l.id, l.ml) * l.qty, 0);
function deliveryFee(city) {
  return catalog.deliveryFee(city, goodsTotal());
}

function save() {
  localStorage.setItem(KEY, JSON.stringify(cart));
  const count = document.getElementById("cart-count");
  if (count) count.textContent = String(cart.reduce((s, l) => s + l.qty, 0));
}
function toast(message) {
  let el = document.getElementById("toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "toast";
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.className = "show";
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { el.className = ""; }, 1600);
}
function add(id, ml) {
  const p = product(id);
  if (!p || unitPrice(id, ml) == null) return;
  const key = id + "|" + ml;
  const hit = cart.find((l) => l.key === key);
  if (hit) hit.qty += 1;
  else cart.push({ key, id, ml: Number(ml), qty: 1 });
  save();
  toast("تمت الإضافة إلى السلة");
  if (!document.getElementById("drawer").hidden) renderCart();
}
function setQty(key, qty) {
  const line = cart.find((l) => l.key === key);
  if (!line) return;
  if (qty <= 0) {
    const p = product(line.id);
    if (!confirm("إزالة " + p.name + " " + line.ml + " مل من السلة؟")) return;
    cart = cart.filter((l) => l.key !== key);
  } else line.qty = qty;
  save();
  renderCart();
}

function renderHome() {
  document.getElementById("app").innerHTML = `
    <section class="hero">
      <img class="logo" src="assets/miss-dior.jpg" alt="زجاجة عطر" />
      <p class="israa">ISRAA</p>
      <p class="ar">اسراء</p>
      <h1>فخامتك تبدأ بحجمك</h1>
      <p>عطور بصور زجاجاتها الأصلية، بأحجام ٣٠ و٤٠ و٥٠ مل حين يتوفر سعرها، والدفع عند الاستلام.</p>
      <p class="brands">GUCCI · DIOR · ARMANI</p>
    </section>
    <section class="grid" id="store">${catalog.allProducts().map((p) => `
      <article class="card">
        ${p.image ? `<img src="${esc(p.image)}" alt="${esc(p.brand)} ${esc(p.name)}" />` : ""}
        <p class="brand">${esc(p.brand)}</p>
        <h2>${esc(p.name)}</h2>
        <p>${esc(p.blurb)}</p>
        <div class="sizes">${Object.entries(p.prices).map(([ml, price]) =>
          `<button type="button" class="size" data-id="${esc(p.id)}" data-ml="${esc(ml)}">${ml} مل<br><b>${money(price)}</b> <s>${money(oldPrice(price))}</s></button>`
        ).join("")}</div>
      </article>`).join("")}</section>
    <section class="trust">
      <h2>قبل الطلب</h2>
      <ul>
        <li>الدفع نقداً عند الاستلام بعد معاينة الطلب.</li>
        <li>التوصيل من ₪20 ومجاني من ${money(catalog.FREE_FROM)}. غزة غير متاحة حالياً.</li>
        <li>إذا تأخر التوصيل عن 3 أيام، يمكنك إلغاء الطلبية مجاناً.</li>
        <li>التعبئة الصغيرة ليست زجاجة الماركة الأصلية.</li>
      </ul>
    </section>`;
  document.querySelectorAll(".size").forEach((b) => { b.onclick = () => add(b.dataset.id, b.dataset.ml); });
}

function renderCart() {
  const body = document.getElementById("cart-body");
  if (!cart.length) {
    body.innerHTML = `<p class="empty">السلة فارغة. أضيفي عطراً من المتجر ثم ارجعي لهون.</p>`;
    return;
  }
  const city = (document.querySelector("[name=city]") || {}).value || "رام الله";
  const fee = deliveryFee(city);
  const total = fee == null ? null : goodsTotal() + fee;
  body.innerHTML = `
    <table>
      <tbody>${cart.map((l) => {
        const p = product(l.id);
        return `<tr>
          <td><img src="${p.image}" alt="" width="56" height="56"></td>
          <td>${p.brand}<br>${p.name}<br>${l.ml} مل</td>
          <td>${money(unitPrice(l.id, l.ml))}<br><s class="was">${money(oldPrice(unitPrice(l.id, l.ml)))}</s></td>
          <td>
            <button type="button" data-dec="${l.key}">−</button>
            ${l.qty}
            <button type="button" data-inc="${l.key}">+</button>
          </td>
          <td>${money(unitPrice(l.id, l.ml) * l.qty)}</td>
        </tr>`;
      }).join("")}</tbody>
    </table>
    <form class="checkout" id="checkout">
      <p>إتمام الطلب كزائر. الحساب غير مطلوب.</p>
      <label>الاسم الكامل<input name="name" required placeholder="الاسم" /></label>
      <label>الهاتف<input name="phone" required placeholder="05xxxxxxxx" inputmode="tel" /></label>
      <label>المدينة<input name="city" required placeholder="رام الله" value="رام الله" /></label>
      <label>العنوان<input name="address" required placeholder="الشارع والحي" /></label>
      <label class="cod"><input type="radio" name="pay" value="cod" checked /> الدفع عند الاستلام · المفضل</label>
      <p>العطور ${money(goodsTotal())}</p>
      <p id="fee-line"></p>
      <p class="total">الإجمالي <span id="due"></span></p>
      <p>يمكنك التحقق من الطلبية قبل الاستلام.</p>
      <p class="guarantee">إذا تأخر التوصيل عن 3 أيام، يمكنك إلغاء الطلبية مجاناً.</p>
      <button class="add" type="submit">تأكيد الطلب</button>
      <p class="thanks">Thank you for choosing our store ❤️</p>
    </form>`;
  const paintFee = () => {
    const value = document.querySelector("[name=city]").value.trim();
    const next = deliveryFee(value);
    document.getElementById("fee-line").textContent = next == null ? "لا نوصّل إلى هذه المدينة حالياً." : (next === 0 ? "التوصيل مجاني" : "التوصيل " + money(next));
    document.getElementById("due").textContent = next == null ? "—" : money(goodsTotal() + next);
    document.querySelector("#checkout button").disabled = next == null;
  };
  document.querySelector("[name=city]").oninput = paintFee;
  paintFee();
  body.querySelectorAll("[data-inc]").forEach((b) => { b.onclick = () => setQty(b.dataset.inc, cart.find((l) => l.key === b.dataset.inc).qty + 1); });
  body.querySelectorAll("[data-dec]").forEach((b) => { b.onclick = () => setQty(b.dataset.dec, cart.find((l) => l.key === b.dataset.dec).qty - 1); });
  document.getElementById("checkout").onsubmit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const city = form.city.value.trim();
    if (deliveryFee(city) == null) return;
    const button = form.querySelector("button");
    button.disabled = true;
    let error = form.querySelector(".order-error");
    if (!error) {
      error = document.createElement("p");
      error.className = "order-error bad";
      button.before(error);
    }
    error.textContent = "";
    if (!window.IsraaOrders) {
      error.textContent = "تعذر الاتصال بقاعدة الطلبات. السلة بقيت كما هي.";
      button.disabled = false;
      return;
    }
    try {
      const id = await window.IsraaOrders.place({
        name: form.name.value,
        phone: form.phone.value,
        city,
        address: form.address.value
      }, cart.map((line) => ({ id: line.id, ml: line.ml, qty: line.qty })));
      cart = [];
      save();
      const signedIn = Boolean(window.IsraaAuthUser);
      body.innerHTML = `<p class="empty">تم حفظ الطلب ${id}. الدفع عند الاستلام، ويمكنك التحقق من الطلبية قبل الاستلام.${signedIn ? " حالة الطلب تظهر في حسابي." : " أنشئي حساباً قبل الطلب إذا أردتِ متابعة الحالة من حسابي."}</p>`;
    } catch (err) {
      error.textContent = err && err.message && !String(err.message).includes("Firebase")
        ? err.message
        : "تعذر حفظ الطلب. السلة بقيت كما هي. قد تحتاج قواعد Firestore إلى النشر.";
      button.disabled = false;
    }
  };
}

function openCart() {
  document.getElementById("drawer").hidden = false;
  renderCart();
}
document.getElementById("open-cart").onclick = (e) => { e.preventDefault(); openCart(); };
document.getElementById("close-cart").onclick = () => { document.getElementById("drawer").hidden = true; };
document.getElementById("drawer").onclick = (e) => { if (e.target.id === "drawer") document.getElementById("drawer").hidden = true; };
save();
renderHome();
document.addEventListener("israa-prices", () => {
  cart = cart.filter((line) => catalog.unitPrice(line.id, line.ml) != null);
  save();
  renderHome();
  if (!document.getElementById("drawer").hidden) renderCart();
});
const adminLink = document.querySelector(".site a");
if (adminLink && location.search.includes("emulator")) adminLink.href = "admin.html?emulator=1";
