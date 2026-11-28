# وئام للعطور (Weam) + لوحة دار العبير

Static Arabic RTL perfume store (HTML/CSS/JS SPA) on Firebase project `perfume-w`.

Live customer site: https://perfume-w.web.app

Admin dashboard (after deploy): https://perfume-w.web.app/admin/

## Stack

- Static SPA (`index.html` + ES modules) + Admin SPA (`admin/`)
- Firebase Auth (Google + Email/Password when enabled)
- Cloud Firestore: `customers`, `orders`, `products`, `admins`
- Firebase Storage for optional product image uploads (`products/**`)
- Spark plan — no Cloud Functions

## Local preview

```bash
python3 -m http.server 8080 --bind 127.0.0.1
```

- Store: http://127.0.0.1:8080/
- Admin: http://127.0.0.1:8080/admin/

## First admin (manual)

1. Create the user in Firebase Console → Authentication (Email/Password).
2. Copy the user’s UID.
3. In Firestore, create document `admins/{uid}` (empty map `{}` is enough).
4. Sign in at `/admin/` with that email/password.
5. Customers cannot create `admins` docs (rules deny all client writes).

## Deploy (owner machine)

```bash
firebase use perfume-w
firebase deploy --only hosting,firestore:rules,firestore:indexes,storage
```

Then open Admin → Products → «استيراد الكتالوج الافتراضي» once so prices are enforced from Firestore.

## Notes

- COD checkout writes unpaid `pending` orders (legacy `cod_requested` still reads as Pending).
- Card checkout stays disabled in `payment.js`.
- Sales reports count all non-cancelled orders from live Firestore data.
- Guest checkout and the customer store shell stay intact.
