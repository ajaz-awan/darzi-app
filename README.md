# Darzi (درزی) — tailor's customer & order app

Offline-first Urdu PWA. Data lives on the phone (IndexedDB); optional Supabase sync keeps a cloud copy.

## Run locally
```
npm install
npm run dev        # http://localhost:3000
npm run build && npm start
npx tsx tests/sync.test.ts   # sync logic tests (no network needed)
```

## Settings
Top button (sliders icon): language (اردو / English), theme (Light / Dark / Auto), shop name, backups.
Language and theme are remembered per phone. English switches the layout to left-to-right.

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

## Security notes
- No secrets in the code. The Supabase `anon` key is public by design; access is enforced by the row-level-security policies in `supabase/schema.sql` (each user only reads/writes rows and files under their own user id).
- Never commit `.env.local` (already in `.gitignore`). Never put the Supabase `service_role` key anywhere in this project.
- After you have created the accounts you need, turn **off** new sign-ups: Supabase -> Authentication -> Sign In / Providers -> "Allow new users to sign up". Otherwise anyone who finds the project URL can create accounts and use your free quota.
- Use passwords of 8+ characters.
- Data on the phone and in backup files is not encrypted. Anyone who can open the unlocked phone, or who receives the backup file, can read the records.
- `next.config.mjs` sets security headers and a Content-Security-Policy (the app may only connect to itself and your Supabase project).
- Backup files are validated on restore (types, ranges, only image/audio data).
- Run `npm audit --omit=dev` now and then; keep Next.js updated.
