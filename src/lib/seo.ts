// Sinais de SEO compartilhados pelas rotas.

export const SITE_NAME = "Assistente Certifica+";

/** Descrição única para todas as páginas: o site é uma ferramenta interna, nada é público. */
export const SITE_DESCRIPTION = "Ferramenta interna Certifica+ — acesso restrito à equipe";

/** Título único por página: "<página> · Assistente Certifica+". */
export function pageTitle(page: string) {
  return `${page} · ${SITE_NAME}`;
}

/**
 * Todas as páginas são privadas (ferramenta corporativa): nenhuma deve aparecer em buscadores.
 * Aplicado uma vez no layout raiz (__root.tsx), vale para todas as rotas. Vai como meta tag
 * (lida depois que a página renderiza) e como cabeçalho HTTP X-Robots-Tag (lido já na resposta
 * do servidor, mesmo nas rotas renderizadas só no navegador).
 * Não bloqueie essas rotas no robots.txt: o buscador precisa acessar a página para ver o noindex.
 */
export const NOINDEX_META = { name: "robots", content: "noindex, nofollow" } as const;
export const NOINDEX_HEADERS: Record<string, string> = { "X-Robots-Tag": "noindex, nofollow" };

/** Resposta para GET em rotas de API que só aceitam POST (evita página vazia com status 200). */
export function methodNotAllowed(allow = "POST") {
  return new Response("Método não permitido", {
    status: 405,
    headers: { Allow: allow, "X-Robots-Tag": "noindex, nofollow" },
  });
}
