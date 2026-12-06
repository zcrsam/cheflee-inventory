# Shared accounts and inventory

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
5. On the device/browser that currently has the inventory data, connect the app to Supabase first. Then host the updated `inventory-management.html` on an HTTPS site so the same app URL can be opened on each phone or laptop.
6. In Supabase **Project Settings → API Keys**, copy the **Project URL** and **Publishable key** (or legacy `anon` public key). In the app, log in as an Admin and open **Dashboard → Settings → Shared device connection**. Enter the same values on each device. On a new browser with no local account yet, use the first-run local account setup once to reach Dashboard Settings; after connecting, log in with the shared account. Never use a `service_role` or secret key in this form.
7. On the first device with the existing inventory data, use the initial setup screen to create the first Admin account. After confirming that account can log in, remove the one-time setup secret:

   ```powershell
   supabase secrets unset BOOTSTRAP_TOKEN --project-ref YOUR_PROJECT_REF
   ```

## Existing local data

The first successful shared login uploads saved inventory keys from that browser only when those keys are not already in the shared database. If shared data already exists, it takes precedence for matching keys. The old local password hashes cannot be converted into Supabase Auth accounts; create the first shared Admin and then recreate other staff accounts from **Settings → Account registration**.

Updates are saved to Supabase as they are made. Other already-open devices should reload to fetch the latest shared inventory. Account creator and creation time are stored in the account profile and shown in the Admin account list.
