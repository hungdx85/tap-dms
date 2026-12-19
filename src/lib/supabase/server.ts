import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import type { Account, Preview } from "../preview";

// Local preview only. Each SDK instance owns exactly one rotating session.
// No session material is serialized into RSC props or browser SDK storage.
export function independentClient() {
  return createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
    });
}

type Client = ReturnType<typeof independentClient>;
export type Entry = { client: Client; account: Account; checking?: Promise<Account | null> };
export type Vault = {
  entries: Map<string, Entry>;
  active: string;
  version: string;
  expires: number;
  busy: boolean;
};

const runtime = globalThis as typeof globalThis & { tapPreview?: Map<string, Vault> };
const vaults = runtime.tapPreview ??= new Map<string, Vault>();
export const lifetime = 8 * 60 * 60;
export const cookieName = "tap-preview";

export function findVault(handle?: string) {
  const now = Date.now();
  for (const [key, vault] of vaults) {
    if (vault.expires <= now) vaults.delete(key);
  }
  return handle ? vaults.get(handle) : undefined;
}

export function rotate(old: string, vault: Vault) {
  vaults.delete(old);
  const handle = crypto.randomUUID() + crypto.randomUUID();
  vaults.set(handle, vault);
  return handle;
}

export function forget(handle: string) {
  vaults.delete(handle);
}

export async function identify(client: Client): Promise<Account | null> {
  // getUser verifies with Auth, including after SDK refresh. Never trust role metadata.
  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user) return null;
  const { data: role } = await client.rpc("preview_role");
  if (role !== "admin" && role !== "manager" && role !== "sales") return null;
  const { data } = await client.from("profiles").select("full_name").eq("id",user.id).single();
  return data ? { id: user.id, role, name: data.full_name, email: user.email ?? "" } : null;
}

export function verify(entry: Entry) {
  // Share concurrent verification/refresh only within this account.
  return entry.checking ??= identify(entry.client).then(account => {
    if (!account || account.id !== entry.account.id || account.role !== entry.account.role) return null;
    entry.account = account;
    return account;
  }).finally(() => { entry.checking = undefined; });
}

export async function snapshot(vault: Vault): Promise<Preview | null> {
  const version = vault.version;
  const accounts = (await Promise.all(Array.from(vault.entries.values(), verify)))
    .filter((a): a is Account => !!a);
  const current = accounts.find(a => a.id === vault.active);
  return current && version === vault.version && vault.expires > Date.now()
    ? { ...current, accounts, version } : null;
}
