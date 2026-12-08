import { createMiddleware } from "@tanstack/react-start";
import { getRequest, setResponseStatus } from "@tanstack/react-start/server";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./types";
import { isSupabaseAdminConfigured } from "./client.server";
import { DEV_ADMIN_ID, devAdminBypassEnabled } from "./dev-admin";

export interface AuthContext {
  supabase: any;
  userId: string;
  user: { id: string; email?: string | null };
}

/**
 * Identifica o usuário pelo token de sessão (Authorization: Bearer <jwt>) validado no Supabase.
 * Sem token válido, devolve `null` — NUNCA um usuário padrão. A única exceção é o admin fictício
 * de desenvolvimento local (ver ./dev-admin.ts), que não existe em build de produção.
 */
async function resolveUser(): Promise<AuthContext | null> {
  const devFallback: AuthContext | null = devAdminBypassEnabled()
    ? { supabase: null, userId: DEV_ADMIN_ID, user: { id: DEV_ADMIN_ID, email: null } }
    : null;

  if (!isSupabaseAdminConfigured()) return devFallback;

  const authHeader = getRequest()?.headers?.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token || token === DEV_ADMIN_ID || token === "undefined") return devFallback;

  const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const SUPABASE_PUBLISHABLE_KEY =
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY;

  const supabase = createClient<Database>(SUPABASE_URL!, SUPABASE_PUBLISHABLE_KEY!, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
  });

  try {
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data?.user) return devFallback;
    return { supabase, userId: data.user.id, user: { id: data.user.id, email: data.user.email } };
  } catch {
    return devFallback;
  }
}

/** Exige login válido: sem ele, responde 401 e a função nem chega a rodar. */
export const requireSupabaseAuth = createMiddleware({ type: "function" }).server(
  async ({ next }) => {
    const context = await resolveUser();
    if (!context) {
      setResponseStatus(401);
      throw new Error("Não autenticado: faça login novamente.");
    }
    return next({ context });
  },
);

/** Login opcional (ex.: descobrir se mostra menus de admin). Sem login, `userId` é `null`. */
export const optionalSupabaseAuth = createMiddleware({ type: "function" }).server(
  async ({ next }) => {
    const context = await resolveUser();
    return next({ context: { userId: context?.userId ?? null } });
  },
);
