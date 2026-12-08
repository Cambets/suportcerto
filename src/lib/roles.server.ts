import { setResponseStatus } from "@tanstack/react-start/server";

import { isSupabaseAdminConfigured } from "@/integrations/supabase/client.server";
import { DEV_ADMIN_ID, devAdminBypassEnabled } from "@/integrations/supabase/dev-admin";
import type { Database } from "@/integrations/supabase/types";

export type AppRole = Database["public"]["Enums"]["user_role"];

/** Papéis do usuário na tabela user_roles. Em caso de erro, nenhum papel (nega por padrão). */
export async function getUserRoles(userId: string | null | undefined): Promise<AppRole[]> {
  if (!userId) return [];
  if (userId === DEV_ADMIN_ID) return devAdminBypassEnabled() ? ["admin", "suporte"] : [];
  if (!isSupabaseAdminConfigured()) return [];
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);
    if (error || !Array.isArray(data)) return [];
    return data.map((r) => r.role);
  } catch {
    return [];
  }
}

/** Recusa (403) quem não tem nenhum dos papéis exigidos. Não existe liberação automática. */
export async function assertRole(userId: string | null | undefined, allowed: AppRole[]) {
  const roles = await getUserRoles(userId);
  if (!roles.some((r) => allowed.includes(r))) {
    setResponseStatus(403);
    throw new Error("Acesso negado: seu usuário não tem permissão para esta ação.");
  }
}
