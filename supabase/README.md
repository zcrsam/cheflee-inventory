# Shared accounts and inventory

> **Legacy Supabase setup:** The current app uses MySQL through the Vercel API.
> Do not use these instructions to configure a new deployment; follow
> [`MYSQL_SETUP.md`](../MYSQL_SETUP.md) instead. Keep this folder only as a
> reference while verifying the MySQL migration and preserving the old data.

The app remains local-only until each browser is connected to the same Supabase project. Once connected, user accounts and inventory state are shared. Accounts are created by an admin, and the account list records the creator and creation time.

## Set up the Supabase project

1. In the Supabase SQL Editor, run [`schema.sql`](./schema.sql).
2. From the repository directory, log in to the Supabase CLI, link it to the project, and deploy the account-management function:

   ```powershell
   supabase login
   supabase link --project-ref YOUR_PROJECT_REF
   supabase functions deploy manage-user --no-verify-jwt
   ```

   The function validates admin sessions itself. Its service-role key stays on Supabase and must never be placed in the HTML or browser.
3. Generate and set a one-time bootstrap code as a Supabase Function secret. Keep it private; the first admin enters it in the app's initial setup screen.

   ```powershell
   $bytes = New-Object byte[] 32
   $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
   $rng.GetBytes($bytes)
   $token = [BitConverter]::ToString($bytes).Replace('-', '').ToLowerInvariant()
   supabase secrets set "BOOTSTRAP_TOKEN=$token" --project-ref YOUR_PROJECT_REF
   Write-Output "Enter this one-time code in the app: $token"
   ```

4. Disable public email signups in Supabase Authentication settings. This app creates users through the protected admin function.
5. In Supabase **Project Settings → API Keys**, copy the **Project URL** and **Publishable key** (or legacy `anon` public key). Never use a `service_role` or secret key in the app.
6. On the device/browser that currently has the inventory data, log in with its local Admin account and open **Dashboard → Settings → Shared device connection**. Enter the Supabase URL and public key and save. If this browser has no local account, use the local first-run setup to create an Admin account so you can reach Dashboard Settings.
7. After the app reloads in shared mode, create the first cloud Admin from the login screen using the one-time setup code. The first successful shared login uploads the existing inventory data from that browser. Remove the bootstrap secret after confirming the shared Admin can log in:

   ```powershell
   supabase secrets unset BOOTSTRAP_TOKEN --project-ref YOUR_PROJECT_REF
   ```

8. Host the updated `index.html` on an HTTPS site so the same app URL can be opened on each phone or laptop. On each additional browser, set the same project URL and public key from **Dashboard → Settings** before logging in with the shared account. A fresh browser needs a local first-run Admin account once to reach those settings.

## Existing local data

The first successful shared login uploads saved inventory keys from that browser only when those keys are not already in the shared database. If shared data already exists, it takes precedence for matching keys. The old local password hashes cannot be converted into Supabase Auth accounts; create the first shared Admin and then recreate other staff accounts from **Settings → Account registration**.

Updates are saved to Supabase as they are made. Other already-open devices should reload to fetch the latest shared inventory. Account creator and creation time are stored in the account profile and shown in the Admin account list.

## Inventory activity log

Run the current [`schema.sql`](./schema.sql) again in the Supabase SQL Editor after updating the app. It creates an `activity_logs` table that records stock-entry changes, delivery additions/edits/deletions, and item additions/removals with the authenticated account and server timestamp. The account identity is stamped by a database trigger; only Admin accounts can view the log in the app's **Activity log** tab. The log shows up to the latest 200 shared events and does not backfill changes made before the table was installed.

## Recovering the only Admin account

The login screen's **Forgot Admin password?** flow resets the existing Admin; it does not create another account. It is available only in shared Supabase mode and the function allows recovery only when exactly one Admin profile exists.

1. In the Supabase SQL Editor, find the Admin username:

   ```sql
   select full_name, username, role
   from public.user_profiles
   where role = 'admin';
   ```

2. Generate a temporary recovery code in PowerShell, then add it as the `ADMIN_RECOVERY_TOKEN` secret in **Edge Functions → Secrets**. This is separate from the initial-setup `BOOTSTRAP_TOKEN`. Never share or paste the recovery code into chat.

   ```powershell
   $bytes = New-Object byte[] 32
   $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
   $rng.GetBytes($bytes)
   $recoveryToken = [BitConverter]::ToString($bytes).Replace('-', '').ToLowerInvariant()
   Write-Output $recoveryToken
   ```
3. Deploy the updated function and host the updated app:

   ```powershell
   supabase link --project-ref YOUR_PROJECT_REF
   supabase functions deploy manage-user --no-verify-jwt
   ```

4. On the login screen, choose **Admin**, open **Forgot Admin password?**, and enter the username, temporary code, and a new password.
5. After the reset succeeds, immediately remove `ADMIN_RECOVERY_TOKEN` from **Edge Functions → Secrets**. The reset changes the existing Admin password; it does not change the username or create an account.
