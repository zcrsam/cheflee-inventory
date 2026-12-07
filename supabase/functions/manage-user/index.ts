import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const supabaseUrl = Deno.env.get("SUPABASE_URL");
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const bootstrapToken = Deno.env.get("BOOTSTRAP_TOKEN");
const adminRecoveryToken = Deno.env.get("ADMIN_RECOVERY_TOKEN");

if (!supabaseUrl || !serviceRoleKey) {
  throw new Error("Missing Supabase function environment configuration.");
}

const adminClient = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

class RequestError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function respond(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function normalizeUsername(value: unknown) {
  if (typeof value !== "string") throw new RequestError(400, "Enter a username.");
  const username = value.trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,}$/.test(username)) {
    throw new RequestError(400, "Username needs at least 3 letters, numbers, dots, dashes, or underscores.");
  }
  return username;
}

function loginEmail(username: string) {
  return `${username}@login.lkg-inventory.invalid`;
}

function sameSecret(a: string, b: string) {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return difference === 0;
}

async function createAccount(input: {
  username: string;
  fullName: string;
  password: string;
  role: "admin" | "cashier";
  createdBy: string | null;
  createdByName: string | null;
}) {
  const { data: authData, error: authError } = await adminClient.auth.admin.createUser({
    email: loginEmail(input.username),
    password: input.password,
    email_confirm: true,
    user_metadata: { username: input.username, full_name: input.fullName },
  });

  if (authError || !authData.user) {
    throw new RequestError(409, authError?.message || "Could not create this account.");
  }

  const { data: profile, error: profileError } = await adminClient
    .from("user_profiles")
    .insert({
      id: authData.user.id,
      username: input.username,
      full_name: input.fullName,
      role: input.role,
      created_by: input.createdBy,
      created_by_name: input.createdByName,
    })
    .select("*")
    .single();

  if (profileError || !profile) {
    const cleanup = await adminClient.auth.admin.deleteUser(authData.user.id);
    if (cleanup.error) console.error("Could not remove an auth user after profile creation failed.");
    if (profileError?.code === "23505") throw new RequestError(409, "That username is already taken.");
    throw new RequestError(500, "Could not save the account record.");
  }

  return profile;
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") return respond({ error: "Method not allowed." }, 405);

  try {
    const body = await request.json();
    if (!body || typeof body !== "object") throw new RequestError(400, "Invalid request.");

    if (body.action === "recover-admin") {
      if (!adminRecoveryToken) throw new RequestError(503, "Admin recovery is not configured by the project owner.");
      const suppliedToken = typeof body.recoveryToken === "string" ? body.recoveryToken : "";
      if (!sameSecret(suppliedToken, adminRecoveryToken)) throw new RequestError(403, "The recovery code is incorrect.");

      const username = normalizeUsername(body.username);
      const password = typeof body.password === "string" ? body.password : "";
      if (password.length < 8) throw new RequestError(400, "Password must be at least 8 characters.");

      const { count: adminCount, error: adminCountError } = await adminClient
        .from("user_profiles")
        .select("id", { count: "exact", head: true })
        .eq("role", "admin");
      if (adminCountError) throw new RequestError(500, "Could not check administrator accounts.");
      if (adminCount !== 1) throw new RequestError(409, "This recovery option is only available when exactly one Admin account exists.");

      const { data: profile, error: profileError } = await adminClient
        .from("user_profiles")
        .select("id")
        .eq("username", username)
        .eq("role", "admin")
        .maybeSingle();
      if (profileError || !profile) throw new RequestError(404, "Admin account not found. Check the username.");

      const { error: updateError } = await adminClient.auth.admin.updateUserById(profile.id, { password });
      if (updateError) throw new RequestError(500, "Could not reset the Admin password.");
      return respond({ success: true });
    }

    if (body.action === "bootstrap") {
      if (!bootstrapToken) throw new RequestError(503, "Initial setup is not configured by the administrator.");
      const suppliedToken = typeof body.bootstrapToken === "string" ? body.bootstrapToken : "";
      if (!sameSecret(suppliedToken, bootstrapToken)) throw new RequestError(403, "The setup code is incorrect.");

      const { count, error } = await adminClient
        .from("user_profiles")
        .select("id", { count: "exact", head: true });
      if (error) throw new RequestError(500, "Could not check the initial account status.");
      if (count) throw new RequestError(409, "An account already exists. Log in or ask the administrator to add an account.");

      const username = normalizeUsername(body.username);
      const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
      const password = typeof body.password === "string" ? body.password : "";
      if (!fullName) throw new RequestError(400, "Enter the administrator's full name.");
      if (password.length < 8) throw new RequestError(400, "Password must be at least 8 characters.");

      const profile = await createAccount({
        username,
        fullName,
        password,
        role: "admin",
        createdBy: null,
        createdByName: "Initial setup",
      });
      return respond({ profile });
    }

    const authorization = request.headers.get("Authorization") || "";
    const token = authorization.replace(/^Bearer\s+/i, "");
    if (!token) throw new RequestError(401, "Please log in again.");

    const { data: authData, error: authError } = await adminClient.auth.getUser(token);
    if (authError || !authData.user) throw new RequestError(401, "Your session has expired. Log in again.");

    const { data: caller, error: callerError } = await adminClient
      .from("user_profiles")
      .select("id, username, full_name, role")
      .eq("id", authData.user.id)
      .single();
    if (callerError || !caller) throw new RequestError(403, "This account does not have an inventory profile.");
    if (caller.role !== "admin") throw new RequestError(403, "Only an admin can manage accounts.");

    if (body.action === "create") {
      const username = normalizeUsername(body.username);
      const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
      const password = typeof body.password === "string" ? body.password : "";
      const role = body.role;
      if (!fullName) throw new RequestError(400, "Enter the user's full name.");
      if (password.length < 6) throw new RequestError(400, "Password must be at least 6 characters.");
      if (role !== "admin" && role !== "cashier") throw new RequestError(400, "Choose a valid account role.");
      const profile = await createAccount({
        username,
        fullName,
        password,
        role,
        createdBy: caller.id,
        createdByName: `${caller.full_name} (${caller.username})`,
      });
      return respond({ profile });
    }

    const targetId = typeof body.userId === "string" ? body.userId : "";
    if (!targetId) throw new RequestError(400, "Choose an account.");
    const { data: target, error: targetError } = await adminClient
      .from("user_profiles")
      .select("id, username, role")
      .eq("id", targetId)
      .single();
    if (targetError || !target) throw new RequestError(404, "Account not found. Refresh the account list and try again.");

    if (body.action === "reset-password") {
      const password = typeof body.password === "string" ? body.password : "";
      if (password.length < 6) throw new RequestError(400, "Password must be at least 6 characters.");
      const { error } = await adminClient.auth.admin.updateUserById(target.id, { password });
      if (error) throw new RequestError(500, "Could not reset the password.");
      return respond({ success: true });
    }

    if (body.action === "delete") {
      if (target.id === caller.id) throw new RequestError(400, "You cannot remove your own account while logged in.");
      if (target.role === "admin") {
        const { count, error } = await adminClient
          .from("user_profiles")
          .select("id", { count: "exact", head: true })
          .eq("role", "admin");
        if (error) throw new RequestError(500, "Could not check administrator accounts.");
        if (count !== null && count <= 1) throw new RequestError(400, "The last admin account cannot be removed.");
      }
      const { error } = await adminClient.auth.admin.deleteUser(target.id);
      if (error) throw new RequestError(500, "Could not remove the account.");
      return respond({ success: true });
    }

    throw new RequestError(400, "Unknown account action.");
  } catch (error) {
    if (error instanceof RequestError) return respond({ error: error.message }, error.status);
    console.error("Account management request failed:", error);
    return respond({ error: "Account management failed. Check the Supabase function logs." }, 500);
  }
});
