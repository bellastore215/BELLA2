# أثير (Athar) — متجر عطور + لوحة إدارة

Static Arabic RTL perfume store (HTML/CSS/JS SPA) for Firebase project `fatima-b9f03`.

Live customer site: https://fatima-b9f03.web.app/#/

Admin (after hosting deploy): https://fatima-b9f03.web.app/admin/

## Stack

- Storefront SPA (`index.html` + `js/` + `css/`)
- Admin SPA (`admin/`)
- Firebase Auth (Email/Password + Google when enabled)
- Cloud Firestore: `customers`, `orders`, `products`, `admins`
- Spark plan — no Cloud Functions

## Local preview

```bash
python3 -m http.server 8080 --bind 127.0.0.1
```

- Store: http://127.0.0.1:8080/
- Admin: http://127.0.0.1:8080/admin/

## First admin (manual — required)

Clients **cannot** create or edit `admins/{uid}`. Self-promotion is blocked by security rules.

1. Open [Firebase Console](https://console.firebase.google.com/) → project **fatima-b9f03**.
2. **Authentication** → add a user (Email/Password), or sign up once via the store then copy that user’s UID.
3. Copy the user’s **UID**.
4. **Firestore** → create collection `admins` → document ID = that UID (empty map `{}` is enough).
5. Open `/admin/` and sign in with that email/password.
6. Deploy rules before relying on production protection:

```bash
firebase use fatima-b9f03
firebase deploy --only firestore:rules,firestore:indexes
```

## Deploy hosting (only when asked)

```bash
firebase use fatima-b9f03
firebase deploy --only hosting,firestore:rules,firestore:indexes
```

Optional once after admin login: Admin → Products → «مزامنة الكتالوج إلى Firestore».

## Data notes

| Collection | Written by | Notes |
|---|---|---|
| `customers/{uid}` | Store auth (`js/auth.js`) | `displayName`, `email`, `photoURL`, `provider`, timestamps |
| `orders` | COD checkout (`js/orders.js`) | `pending` + `paymentStatus: unpaid`; value fields `subtotal`, `shipping`, `total` |
| `products` | Admin seed (optional) | Storefront catalog still comes from `js/data.js` |
| `admins/{uid}` | Console / Admin SDK only | Read by admin gate; no client writes |

### Overview KPIs

- **Total Orders**: all orders including cancelled.
- **Total Sales / Order Value**: sum of `total` (subtotal + shipping) for non-cancelled orders — pipeline value, not cash collected at delivery.
- **Pending Orders**: status `pending` (and legacy `cod_requested`).
- **AOV**: Total Order Value ÷ number of non-cancelled orders.

## Preserve / out of scope

- Storefront design, catalog UI, cart, and customer auth flows are preserved.
- Card payment stays disabled until a real gateway is configured.
- This PR does not deploy hosting unless explicitly requested.
