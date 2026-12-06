# N-CHAT

A real-time chat application built with React, TypeScript, Vite and Firebase.

## Features
- Email/password account creation and sign-in with Firebase Authentication
- Live shared chat room powered by Cloud Firestore
- Message history and real-time updates
- File and image attachments stored in Firebase Storage
- Firestore and Storage security rules
- Responsive dark interface
- Netlify deployment configuration

## Firebase setup (one-time)
1. Open https://console.firebase.google.com/ and create a Firebase project.
2. In **Build → Authentication → Get started → Sign-in method**, enable **Email/Password**.
3. In **Build → Firestore Database**, create a database. Choose a region close to your users.
4. In **Build → Storage**, get started and create the default bucket.
5. Open **Project settings → General → Your apps**. Add a Web app and copy its Firebase configuration.
6. Add the six configuration values from that Web app to your deployment environment variables (see below).
7. In **Firestore → Rules**, publish the rules from `firestore.rules`.
8. In **Storage → Rules**, publish the rules from `storage.rules`.

## Local development
```bash
npm install
cp .env.example .env
npm run dev
```
On Windows, copy `.env.example` to `.env` manually, then fill in the six Firebase Web App values.

## Netlify deployment
1. Connect this GitHub repository to Netlify.
2. Build command: `npm run build`; publish directory: `dist`.
3. Add these environment variables in Netlify:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
4. Trigger a new deploy after saving them.

Firebase Web configuration values are intended for client apps. Security is enforced by Firebase Authentication, Firestore Rules and Storage Rules. Never put service-account private keys in frontend code or variables prefixed with `VITE_`.

## Current release
This release includes one shared `#general` room, email/password accounts, live messages and file/image attachments. Direct-message conversations, read receipts and typing indicators are not implemented yet.