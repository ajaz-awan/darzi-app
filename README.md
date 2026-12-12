# NAQSH (نقش) — tailor's customer, measurement & order app

Offline-first Urdu PWA. Data lives on the phone (IndexedDB); optional Supabase sync keeps a cloud copy.

## Run locally
```
npm install
npm run dev        # http://localhost:3000
npm run build && npm start
npx tsx tests/sync.test.ts   # sync logic tests (no network needed)
npx tsx tests/crypt.test.ts  # backup encryption tests
# browser tests (Playwright; start `npm start -- -p 3100` first): tests/phone.mjs i18n.mjs security.mjs lock.mjs voice.mjs backup.mjs
# cloud tests use a fake Supabase: build with NEXT_PUBLIC_SUPABASE_URL=https://fake.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=x, then run tests/cloud.mjs and tests/reset.mjs
```

## Settings
Top button (sliders icon): language (اردو / English), PIN lock, shop name, backups.
The language is remembered per phone; English switches the layout to left-to-right. There is one look only: black bars, cream pages, gold accents.
Measurements move in quarter inches (2, 2.25, 2.5, 2.75, 3 ...); you can also type them.

## Cloud sync setup (free, one time)
1. supabase.com -> New project (free tier).
2. SQL Editor -> paste `supabase/schema.sql` -> Run.
3. Authentication -> Providers -> Email: for the simplest login, turn **off** "Confirm email".
4. Project Settings -> API: copy the Project URL and the `anon` public key.
5. Copy `.env.example` to `.env.local` and fill both values (on Vercel: Project -> Settings -> Environment Variables).
6. In the app: top button (floppy icon) -> "کلاؤڈ بیک اپ" -> create an account once on the tailor's phone.
   After that every change syncs by itself when internet is available. New phone: log in with the same email/password.

7. **Forgot-password emails** need the site address: Supabase -> Authentication -> URL Configuration ->
   set **Site URL** to your Vercel address (e.g. `https://darzi-app-six.vercel.app`) and add Redirect URLs
   `https://darzi-app-six.vercel.app/**` and `http://localhost:3000/**`. Without this the email link points to localhost.
   (Supabase's built-in email sender is limited to a few emails per hour, enough for this app.)

### Forgot password / email, other phones
- **Forgot password:** Settings -> cloud card -> type the email -> "Forgot password?" -> open the link in the email -> choose a new password. Works on any phone.
- **Forgot the email itself:** the email is shown in Settings on any phone that is still logged in. Otherwise the owner finds it in Supabase -> Authentication -> Users and can send a reset from there. Write the login email on paper too.
- **New phone:** open the app link, install it, log in with the same email and password; the records come down by themselves. A backup file also restores on any phone without an account.

Free-tier note: a Supabase project that is not used for a long time gets paused; opening the app regularly avoids that.

## Deploy (Vercel, free)
Push this folder to GitHub, import it in vercel.com, add the two env vars, deploy.
HTTPS is required for the microphone and for installing the app.

## Install on the phone
Open the Vercel link in Chrome (Android) -> menu -> "Add to Home screen" / "Install app".

## Voice typing
A mic button next to the customer name (new order) and next to search types what you say. It uses the browser's own
speech recognition (Chrome on Android), needs internet, and the button is hidden where the browser lacks it.
Urdu UI listens in Urdu, English UI in English.

## Backups
Two layers: automatic cloud sync (if configured) and a manual file backup (top button) that
includes photos and voice notes. You can protect the file with a password (Settings -> "Backup file password"); then the same password is needed to restore, and a forgotten password cannot be recovered. Share the file to WhatsApp / Drive weekly; the app reminds after 7 days.

## Security notes
- No secrets in the code. The Supabase `anon` key is public by design; access is enforced by the row-level-security policies in `supabase/schema.sql` (each user only reads/writes rows and files under their own user id).
- Never commit `.env.local` (already in `.gitignore`). Never put the Supabase `service_role` key anywhere in this project.
- After you have created the accounts you need, turn **off** new sign-ups: Supabase -> Authentication -> Sign In / Providers -> "Allow new users to sign up". Otherwise anyone who finds the project URL can create accounts and use your free quota.
- New accounts need a password of 8+ characters (also set Supabase -> Authentication -> Sign In / Providers -> Email -> minimum password length to 8).
- **Database limits (supabase/schema.sql):** every person can only read and write their own rows; strangers without a login get nothing;
  names, phone numbers, prices, dates, statuses and measurement sizes are checked by the database itself; at most 5000 customers and 20000 orders
  per person; the photo/voice bucket is private, 5 MB per file, pictures and audio only. This was tested on a real Postgres (other users, bad data, flooding).
  Re-run the whole file after pulling a new version (it is safe to run again).
- A voice note stops by itself after 90 seconds. If the app ever breaks, a screen offers "Save backup" and "Reload" instead of a blank page.
- Orders deleted by mistake can be restored from Settings -> "Recently deleted orders" for 30 days. The browser is asked to keep the records even when the phone is low on space.
- Easy passwords (12345678, password, 11111111 ...) are refused for new accounts, and the reset-email button works once a minute.
- **Voice typing privacy:** the browser sends what you say to its speech service (Google, in Chrome) to turn it into text. Customer names are therefore heard by that service. Leave the mic button alone if that is not acceptable.
- **PIN lock** (Settings): a 4-digit PIN is asked when the app opens and after 30 s away. It is stored only as a salted hash and wrong guesses are slowed down. It is a screen lock, not encryption: data on the phone and in backup files is still readable by someone with technical access to the phone, or by whoever receives a backup file.
- "Forgot PIN" erases this phone's records and logs out of the cloud (cloud copies are untouched), so a stranger cannot use it to get in.
- Logging out can also erase the records from the phone (one last sync runs first). A phone that still holds one account's records refuses to log in to a different account, so records never mix.
- Orders you delete are hidden at once; 30 days later they are removed for good from the phone and the cloud (voice notes included). A phone that was offline for more than 30 days with an order that was deleted elsewhere could bring it back.
- `next.config.mjs` sets security headers and a Content-Security-Policy (the app may only connect to itself and your Supabase project).
- Backup files are validated on restore (types, ranges, only image/audio data).
- Run `npm audit --omit=dev` now and then; keep Next.js updated.

## Privacy and safety switches

- **Voice typing** sends the spoken words to the browser's speech service (for example Google). The app asks once before first use, and Settings has an On/Off switch (Off hides every mic button).
- **Backup without a password** asks for confirmation first, because anyone holding the file can read it. Set a backup password in Settings to lock the file.
- **PIN** is only a screen lock for the app. Also set the phone's own screen lock.
- **A phone that was offline for about a month** compares itself fully with the cloud on its next sync, so an order deleted and purged elsewhere is not brought back.

## Accounts page (حساب)

- Shows, for the chosen month: suits taken, money received, total billed; plus open orders, the total still owed, who owes what, and a 6-month chart of money received.
- Money received comes from a per-order payments history (`payments`, with dates). Orders made before it existed count their `paid` amount on the day they were made.
- **Optional PIN just for this page** (Settings → "حساب کا PIN"), separate from the optional whole-app PIN. The page locks again when you leave it or come back after being away. Forgot it: with a cloud account, the account password removes it; without one, only erasing this phone's records does (restore from a backup file).
- The customers list and an order's own sheet still show that customer's balance; only the Accounts tab is behind the PIN.
- **Run `supabase/schema.sql` in the Supabase SQL Editor before using the new version with cloud sync** (it adds the `payments` column; safe to run again).
