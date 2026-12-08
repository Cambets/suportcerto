import { createMiddleware } from "@tanstack/react-start";

// Mesmo comportamento de ./auth-attacher.ts (anexa o token da sessão às chamadas de serverFn),
// mas carrega o cliente Supabase sob demanda. Como este middleware é global (src/start.ts),
// um import estático colocaria o SDK inteiro do Supabase no bundle principal de TODAS as páginas.
// O auth-attacher.ts original é gerado automaticamente e foi mantido intacto.
export const attachSupabaseAuthLazy = createMiddleware({ type: "function" }).client(
  async ({ next }) => {
    const { supabase } = await import("./client");
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    return next({
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  },
);
