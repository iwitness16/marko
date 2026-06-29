# Firebase Setup for 86PARTS

Project **`parts-e6709`** is configured in `firebase-config.js`.  
**You do NOT need Firebase Storage** — product images are compressed in the browser and stored as base64 inside Firestore (same free approach as idmilly).

---

## Checklist (Firebase Console)

### 1. Enable Firestore
- **Build → Firestore Database → Create database**
- Production mode, pick a region (e.g. `us-central1`)

### 2. Publish Firestore rules
- **Firestore → Rules** → paste **`firestore.rules`** → **Publish**

### 3. Enable Authentication
- **Authentication → Sign-in method → Email/Password → Enable**
- **Users → Add user**
  - Email: `86partz.official@gmail.com`
  - Password: your chosen admin password

### 4. Authorized domains
- **Authentication → Settings → Authorized domains**
- Ensure: `86partz.com`, `www.86partz.com`, `localhost`

### 5. Firestore index (if prompted after first product)
- Collection `products`: `active` Asc + `createdAt` Desc  
- Or click the link in the browser console error to auto-create

---

## How images work (no Storage)

| Source | Stored as | Cost |
|--------|-----------|------|
| Existing static files (`51a.jpg`) | Filename string in Firestore | Free |
| Admin upload | Compressed base64 data URL in Firestore | Free (Firestore free tier) |
| Legacy static products | Unchanged JS files on site | Free |

Upload flow (same pattern as idmilly):
1. Admin selects image → browser compresses via canvas (`image-utils.js`)
2. Compressed base64 saved on the product document in Firestore
3. Storefront & admin display with `<img src="data:image/jpeg;base64,...">`

Limits:
- ~400 KB compressed per image (auto-reduced quality if needed)
- Max 5 images per product
- Firestore document max 1 MB total

---

## Admin dashboard

URL: **`https://86partz.com/admin.html`**

Sign in with `86partz.official@gmail.com` + your Auth password.

---

## Skip these (not required)

- ~~Firebase Storage~~ — do not enable; no paid plan needed
- ~~`storage.rules`~~ — not used

---

## Troubleshooting

| Issue | Fix |
|-------|-----|
| Sign-in fails | Create user in Authentication → Users |
| "Image too large" | Use a smaller photo or an existing filename like `51a.jpg` |
| Products not on site | Publish `firestore.rules`; ensure `active: true` |
| Index error | Click console link to create composite index |

---

## Security

Client API keys in `firebase-config.js` are public by design. Access is controlled by Firestore rules + Auth (admin email only for writes).
