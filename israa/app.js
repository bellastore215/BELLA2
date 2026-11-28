const PRODUCTS = [
  { id: "miss-dior", brand: "Dior", name: "Miss Dior Chérie", image: "assets/miss-dior.jpg", blurb: "ورد ناعم ولمسة فواكه، هدية أنيقة للمساء.", sizes: { 20: 96, 30: 138, 40: 176 } },
  { id: "diamonds", brand: "Emporio Armani", name: "Diamonds", image: "assets/armani-diamonds.jpg", blurb: "زجاجة ماسية شفافة بمسك نظيف ولمعة خفيفة.", sizes: { 20: 84, 30: 118, 40: 152 } },
  { id: "acqua", brand: "Giorgio Armani", name: "Acqua di Giò", image: "assets/acqua.jpg", blurb: "نسيم بحري منعش، والاسم ظاهر على الزجاجتين.", sizes: { 20: 78, 30: 112, 40: 146 } },
  { id: "gucci-no3", brand: "Gucci", name: "N°3", image: "assets/gucci-no3.jpg", blurb: "زجاجة غوتشي الكلاسيكية، دفء خشبي وحضور هادئ.", sizes: { 20: 124, 30: 176, 40: 228 } }
];
const KEY = "israa-perfume-cart";
const FREE_FROM = 250;
let cart = [];
try { cart = JSON.parse(localStorage.getItem(KEY) || "[]").filter((l) => PRODUCTS.some((p) => p.id === l.id)); } catch { cart = []; }

const money = (n) => "₪" + Number(n).toFixed(2);
const oldPrice = (n) => Math.round(Number(n) * 1.2 * 100) / 100;
const product = (id) => PRODUCTS.find((p) => p.id === id);
const goodsTotal = () => cart.reduce((s, l) => s + l.price * l.qty, 0);
function deliveryFee(city) {
  if (!city) return 20;
  if (city.includes("غزة")) return null;
  if (goodsTotal() >= FREE_FROM) return 0;
  if (city.includes("القدس") || city.includes("أريحا")) return 30;
  if (city.includes("رام الله")) return 20;
  return 25;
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
  const key = id + "|" + ml;
  const hit = cart.find((l) => l.key === key);
  if (hit) hit.qty += 1;
  else cart.push({ key, id, ml: Number(ml), price: p.sizes[ml], qty: 1 });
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
      <p>عطور بصور زجاجاتها الأصلية، تعبئة ٢٠ و٣٠ و٤٠ مل، والدفع عند الاستلام.</p>
      <p class="brands">GUCCI · DIOR · ARMANI</p>
    </section>
    <section class="grid" id="store">${PRODUCTS.map((p) => `
      <article class="card">
        <img src="${p.image}" alt="${p.brand} ${p.name}" />
        <p class="brand">${p.brand}</p>
        <h2>${p.name}</h2>
        <p>${p.blurb}</p>
        <div class="sizes">${Object.entries(p.sizes).map(([ml, price]) =>
          `<button type="button" class="size" data-id="${p.id}" data-ml="${ml}">${ml} مل<br><b>${money(price)}</b> <s>${money(oldPrice(price))}</s></button>`
        ).join("")}</div>
      </article>`).join("")}</section>
    <section class="trust">
      <h2>قبل الطلب</h2>
      <ul>
        <li>الدفع نقداً عند الاستلام بعد معاينة الطلب.</li>
        <li>التوصيل من ₪20 ومجاني من ${money(FREE_FROM)}. غزة غير متاحة حالياً.</li>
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
          <td>${money(l.price)}<br><s class="was">${money(oldPrice(l.price))}</s></td>
          <td>
            <button type="button" data-dec="${l.key}">−</button>
            ${l.qty}
            <button type="button" data-inc="${l.key}">+</button>
          </td>
          <td>${money(l.price * l.qty)}</td>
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
  document.getElementById("checkout").onsubmit = (e) => {
    e.preventDefault();
    if (deliveryFee(document.querySelector("[name=city]").value.trim()) == null) return;
    cart = [];
    save();
    body.innerHTML = `<p class="empty">تم استلام الطلب. الدفع عند الاستلام، ويمكنك التحقق من الطلبية قبل الاستلام.</p>`;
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
