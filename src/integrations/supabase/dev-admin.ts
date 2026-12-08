// Usuário administrativo fictício, SOMENTE para desenvolvimento local.
//
// Trava dupla, avaliada no servidor:
//   1. `import.meta.env.DEV` — o Vite troca por `false` em todo build de produção, então este
//      caminho nem existe no código publicado (Vercel).
//   2. `SC_DEV_ADMIN=1` — precisa ser ligado explicitamente no ambiente local de quem roda `npm run dev`.
// Sem as duas condições, não há usuário fictício: sem login válido, a requisição é recusada.
export const DEV_ADMIN_ID = "admin-local-dev";

/** Servidor: o atalho de desenvolvimento está ligado? Nunca é `true` em build de produção. */
export function devAdminBypassEnabled(): boolean {
  return import.meta.env.DEV === true && process.env.SC_DEV_ADMIN === "1";
}

/** Navegador: o visitante é o admin fictício de desenvolvimento? Sempre `false` em produção. */
export function isDevAdminVisitor(): boolean {
  return (
    import.meta.env.DEV === true &&
    typeof window !== "undefined" &&
    localStorage.getItem("visitor_id") === DEV_ADMIN_ID
  );
}
