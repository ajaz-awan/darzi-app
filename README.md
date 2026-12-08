# Darzi (درزی) — tailor's customer & order app

Offline-first Urdu PWA. Data lives on the phone (IndexedDB); optional Supabase sync keeps a cloud copy.

## Run locally
```
npm install
npm run dev        # http://localhost:3000
npm run build && npm start
npx tsx tests/sync.test.ts   # sync logic tests (no network needed)
```

## Cloud sync setup (free, one time)
1. supabase.com -> New project (free tier).
2. SQL Editor -> paste `supabase/schema.sql` -> Run.
3. Authentication -> Providers -> Email: for the simplest login, turn **off** "Confirm email".
4. Project Settings -> API: copy the Project URL and the `anon` public key.
5. Copy `.env.example` to `.env.local` and fill both values (on Vercel: Project -> Settings -> Environment Variables).
6. In the app: top button (floppy icon) -> "کلاؤڈ بیک اپ" -> create an account once on the tailor's phone.
   After that every change syncs by itself when internet is available. New phone: log in with the same email/password.

Free-tier note: a Supabase project that is not used for a long time gets paused; opening the app regularly avoids that.

## Deploy (Vercel, free)
Push this folder to GitHub, import it in vercel.com, add the two env vars, deploy.
HTTPS is required for the microphone and for installing the app.

## Install on the phone
Open the Vercel link in Chrome (Android) -> menu -> "Add to Home screen" / "Install app".

## Backups
Two layers: automatic cloud sync (if configured) and a manual file backup (top button) that
includes photos and voice notes. Share the file to WhatsApp / Drive weekly; the app reminds after 7 days.
