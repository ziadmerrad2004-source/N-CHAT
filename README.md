# N-CHAT

A real-time single-room chat built with React, TypeScript, Vite and Supabase.

## Features
- Email/password sign-up and sign-in through Supabase Auth
- Shared real-time message room using Supabase Realtime
- Row Level Security: only authenticated users can read and send messages
- Responsive dark interface
- Netlify deployment configuration

## 1. Supabase setup
1. Create or open your Supabase project.
2. Open **SQL Editor**.
3. Run the complete script in `supabase/schema.sql`.
4. In **Authentication → Providers → Email**, make sure Email is enabled.
5. For a quick first test, you may disable email confirmation in the Email provider settings. For production, keep confirmation enabled and configure SMTP.
6. In **Project Settings → API**, copy the Project URL and the publishable key (or legacy anon key).

## 2. Local development
```bash
npm install
cp .env.example .env
npm run dev
```
Fill `.env` with your Supabase values. On Windows, you can copy `.env.example` to `.env` manually.

## 3. Netlify deployment
1. Import this GitHub repository into Netlify.
2. Set build command to `npm run build` and publish directory to `dist` (also defined in `netlify.toml`).
3. Add these environment variables in Netlify:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Trigger a new deploy after saving the variables.

Use the Supabase **publishable key** or legacy **anon key** for the browser variable. Never use `service_role` or a secret key in a `VITE_` variable or frontend code.

## 4. Authentication URL configuration
In Supabase **Authentication → URL Configuration**, set your deployed Netlify URL as the Site URL and add it to Redirect URLs. Replace the example with your actual Netlify domain.

## Notes
This first release is a single shared room. Direct messages, file uploads, typing indicators, and user profiles are not included yet.