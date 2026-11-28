# وئام للعطور (Weam)

Static Arabic RTL perfume store (HTML/CSS/JS SPA) hosted on Firebase Hosting project `perfume-w`.

Live: https://perfume-w.web.app

## Stack

- Static SPA (`index.html` + ES modules)
- Firebase Auth (Google + Email/Password when enabled in Console)
- Cloud Firestore (`customers/{uid}`, `orders` for COD requests)
- Spark plan only — no Cloud Functions / Blaze features

## Local preview

Serve the repo root over HTTP (modules need a server):

```bash
python3 -m http.server 8080 --bind 127.0.0.1
```

Open http://127.0.0.1:8080

## Deploy (owner machine with Firebase CLI)

```bash
firebase use perfume-w
firebase deploy --only hosting,firestore:rules
```

## Notes

- Card checkout stays disabled in `payment.js` until a real gateway exists.
- COD checkout writes an unpaid `cod_requested` order; it never marks payment as paid.
- Guest checkout works without signing in.
