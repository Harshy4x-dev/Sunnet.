# Sunnet.

**BUY. SELL. ADVERTISE. GROW.**

SUNNET is a Nigeria-first marketplace.

## Hosting

- Deploy on Vercel from the GitHub repository `Harshy4x-dev/Sunnet.`.
- The application uses static HTML pages and Vercel Node.js Functions in `/api`.
- Netlify configuration and functions have been removed.

## Firebase setup

The browser app is connected to Firebase project `sunnet-6`.
Enable Email/Password in Firebase Authentication. Create Firestore and Storage, then publish `firestore.rules` and `storage.rules`.

Add the Vercel production domain and preview domain to Firebase Authentication's Authorized domains.

## Vercel environment variables

Set these in the Vercel project settings. Never commit private keys or API secrets.

| Variable | Purpose |
| --- | --- |
| `FIREBASE_PROJECT_ID` | `sunnet-6` |
| `FIREBASE_CLIENT_EMAIL` | Firebase service-account client email |
| `FIREBASE_PRIVATE_KEY` | Firebase service-account private key |
| `SUNNET_ADMIN_UID` | UID of the one authorised SUNNET administrator |
| `OPENAI_API_KEY` | AI listing moderation and review |
| `IMAGEKIT_PRIVATE_KEY` | Server-side ImageKit private key |
| `IMAGEKIT_PUBLIC_KEY` | ImageKit public key |

Use a Firebase service account created inside the new `sunnet-6` project. The private key must be stored only as a Vercel environment variable. For the multiline private key, paste the full key; the server code converts escaped newlines.

## Current implementation

- Firebase Authentication, Firestore and Storage client connection.
- Vercel API routes for AI listing review, ImageKit upload signatures and protected admin overview.
- Product submission with phone image picker and ImageKit upload.
- AI-approved listings or human-review fallback.
- Firestore rules that prevent users from assigning themselves administrator privileges or editing payment/admin-only fields.
- Existing marketplace, cart and advertiser campaign screens remain in the repository.

## Payments

Checkout and wallet funding remain disabled until the Flutterwave server-side payment flow, webhook verification and ledger rules are implemented. Never mark a payment as paid from browser-side code.
