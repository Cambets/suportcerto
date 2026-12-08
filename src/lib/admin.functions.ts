import { createServerFn } from "@tanstack/react-start";
import { optionalSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { getUserRoles } from "@/lib/roles.server";

// Diz à interface quais menus mostrar. Sem login ou sem papel: nada de admin/suporte
// (antes, "sem papel" e "erro" viravam admin). A permissão real é checada em cada função.
export const checkIsAdmin = createServerFn({ method: "GET" })
  .middleware([optionalSupabaseAuth])
  .handler(async ({ context }) => {
    const roles = await getUserRoles(context.userId);
    return {
      isAdmin: roles.includes("admin"),
      isSuporte: roles.includes("suporte"),
      roles,
    };
  });
