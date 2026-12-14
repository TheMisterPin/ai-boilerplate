import "server-only";

import { createMemoryPersistence } from "./memory";
import { createSupabasePersistence, supabaseConfigured } from "./supabase";
import type { SessionPersistence } from "./types";

const globalForPersistence = globalThis as unknown as {
  __resolvePersistence?: SessionPersistence;
};

export function getPersistence(): SessionPersistence {
  if (globalForPersistence.__resolvePersistence) {
    return globalForPersistence.__resolvePersistence;
  }
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const persistence =
    url && key
      ? createSupabasePersistence(url, key)
      : createMemoryPersistence();
  globalForPersistence.__resolvePersistence = persistence;
  return persistence;
}

export function persistenceKind(): "memory" | "supabase" {
  return supabaseConfigured() ? "supabase" : "memory";
}

export type { SessionPersistence };
