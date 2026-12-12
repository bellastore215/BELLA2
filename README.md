# أثير (Athar) — متجر عطور + بوابة إدارة

Static Arabic RTL perfume store (HTML/CSS/JS SPA) for Firebase project `fatima-b9f03` (Spark).

Live customer site: https://fatima-b9f03.web.app/#/

Admin (after hosting deploy): https://fatima-b9f03.web.app/admin/

## Stack

- Storefront SPA (`index.html` + `js/` + `css/`)
- Admin portal (`admin/`) — RTL Arabic, Athar identity
- Firebase Auth (Email/Password + Google when enabled)
- Cloud Firestore + Storage (product images)
- Spark plan — **no Cloud Functions** (periodic reports are manual-only)

## Local preview

```bash
python3 -m http.server 8080 --bind 127.0.0.1
```

- Store: http://127.0.0.1:8080/
- Admin: http://127.0.0.1:8080/admin/

## First admin (manual — required)

Clients **cannot** create or edit `admins/{uid}`. Self-promotion is blocked by security rules (customers cannot set `role` / `isAdmin` on their profile).

1. Open [Firebase Console](https://console.firebase.google.com/) → project **fatima-b9f03**.
2. **Authentication** → add Email/Password user (or copy UID of an existing user).
3. **Firestore** → create `admins/{uid}` (empty map `{}` is enough).
4. Open `/admin/` and sign in with that email/password.
5. Deploy rules before production use:

```bash
firebase use fatima-b9f03
firebase deploy --only firestore:rules,firestore:indexes,storage
```

## Deploy hosting (only when asked)

```bash
firebase use fatima-b9f03
firebase deploy --only hosting,firestore:rules,firestore:indexes,storage
```

After first admin login: **Products → مزامنة الكتالوج + المخزون** once.

## Collections

| Collection | Who writes | Notes |
|---|---|---|
| `admins/{uid}` | Console / Admin SDK only | Gate for `/admin/` |
| `customers/{uid}` | Store auth | No admin flags allowed |
| `orders` | Checkout + admin status updates | `statusHistory`, stock reserve flags |
| `products` | Admin | Optional ops catalog; storefront still uses `js/data.js` |
| `inventory/{productId}` | Checkout decrement + admin | Stock per `20`/`30`/`40` |
| `adminActivity` | Admin | Action audit log |
| `notifications` | Admin portal | Alerts (low stock, cancellations, …) |
| `reports` | Admin (manual generate) | Saved periodic snapshots |

### Order status workflow

`new → pending_confirmation → confirmed → preparing → ready_for_delivery → shipped → delivered`  
Also: `cancelled`, `returned` (restore reserved inventory once).

Legacy aliases still normalize (`pending` / `cod_requested` → `pending_confirmation`, `out_for_delivery` → `shipped`).

### Metrics

- **Delivered revenue**: sum of `total` where status is `delivered`.
- **Pipeline value / AOV**: non-cancelled & non-returned orders.
- Cancelled / returned never count as sales.

## Spark limits (explicit)

- **No scheduled reports** without upgrading to Blaze + Cloud Functions. UI supports manual generate + history only.
- Inventory decrement on guest checkout uses client transactions + decrement-only rules (not as strong as Admin SDK / Functions). Prefer seeding inventory and monitoring new orders promptly.
- Storage image uploads need Storage enabled; free-tier quotas apply.

## Preserve / out of scope

- Customer storefront design, catalog UI, cart, and auth UX are preserved.
- Card payment stays disabled until a real gateway is configured.
