# MySQL deployment setup

The app now uses a same-origin Vercel API with MySQL on Railway. The MySQL
credentials stay in Vercel environment variables and are never entered into
the browser.

## Before deploying

- Keep the old Supabase project and its data unchanged until the MySQL version
  has been checked and any needed data has been transferred.
- Supabase accounts and inventory are not imported automatically. Existing
  Supabase passwords cannot be reused; create new accounts in MySQL.
- The first signed-in browser with local inventory uploads keys that are
  missing from the new MySQL database. Existing shared Supabase inventory is
  not downloaded by this app.

## Railway

1. Create a Railway project and add a MySQL service.
2. Open the MySQL query console and run `mysql/schema.sql`.
3. Generate or enable a public TCP connection for the database. Vercel cannot
   use Railway's private-only hostname.
4. Keep the public connection URL private. Do not paste it into the app,
   source files, chat, or GitHub.

## Vercel

1. Import this repository into Vercel and deploy the `mysql-migration` branch
   for setup and testing. Do not replace `main` until the service is verified.
2. Add these environment variables to the Vercel project:
   - `MYSQL_URL`: Railway's public `mysql://...` connection URL.
   - `AUTH_SECRET`: a private random value with at least 32 characters.
   - `BOOTSTRAP_TOKEN`: a separate private, one-time code for initial Admin
     creation.
   - `MYSQL_SSL`: set to `true` only when the Railway connection requires TLS.
3. Redeploy after saving the environment variables.
4. Open the deployed app. Create the first Admin using `BOOTSTRAP_TOKEN`, then
   add cashier and other Admin accounts from Settings.
5. After first-time setup, remove `BOOTSTRAP_TOKEN` from Vercel and redeploy.

Use a password manager or a trusted password generator for both secret values.
Never put either value in this repository or share it in chat. If Admin
recovery is needed later, set a private `ADMIN_RECOVERY_TOKEN` in Vercel; remove
it and redeploy immediately after recovery.

## Verify before switching over

- Confirm Admin and Cashier login on more than one device.
- Confirm inventory changes appear on the other device after signing in.
- Confirm account creation, password reset, backups, and activity logging.
- Keep Supabase available as a backup until the required records are verified
  in MySQL.
