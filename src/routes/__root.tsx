import { createRootRouteWithContext, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";

import appCss from "../styles.css?url";
import { NOINDEX_HEADERS, NOINDEX_META, SITE_DESCRIPTION, SITE_NAME } from "@/lib/seo";

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: SITE_NAME },
      { name: "description", content: SITE_DESCRIPTION },
      // Ferramenta corporativa: nenhuma página deve ser indexada.
      NOINDEX_META,
      { property: "og:site_name", content: "Certifica+" },
      { property: "og:type", content: "website" },
      { property: "og:locale", content: "pt_BR" },
      { property: "og:title", content: SITE_NAME },
      { property: "og:description", content: SITE_DESCRIPTION },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      // Favicon Syngular: SVG com a palavra "syngular"; .ico para navegadores sem suporte a SVG.
      { rel: "icon", type: "image/svg+xml", href: "/syngular-favicon.svg" },
      { rel: "icon", href: "/favicon.ico", sizes: "any" },
    ],
  }),
  // Cabeçalho HTTP X-Robots-Tag em todas as respostas de página (lido antes de qualquer JavaScript).
  headers: () => NOINDEX_HEADERS,
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: () => (
    <div className="flex min-h-screen items-center justify-center">
      <div className="text-center">
        <h1 className="text-5xl font-bold">404</h1>
        <p className="mt-2 text-muted-foreground">Página não encontrada</p>
        <a href="/" className="mt-4 inline-block text-primary underline">Voltar</a>
      </div>
    </div>
  ),
  errorComponent: ({ error, reset }) => (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold">Algo deu errado</h1>
        <p className="mt-2 text-sm text-muted-foreground">{error?.message || "Ocorreu um erro inesperado."}</p>
        <div className="mt-4 flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={reset}
            className="rounded-md bg-primary px-4 py-2 text-primary-foreground text-sm font-medium hover:bg-primary/90 transition cursor-pointer"
          >
            Tentar de novo
          </button>
          <a
            href="/chat"
            className="rounded-md border border-input bg-background px-4 py-2 text-sm font-medium hover:bg-muted transition"
          >
            Voltar ao chat
          </a>
        </div>
      </div>
    </div>
  ),
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <head><HeadContent /></head>
      <body>{children}<Scripts /></body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  return (
    <QueryClientProvider client={queryClient}>
      <Outlet />
      <Toaster richColors position="bottom-right" />
    </QueryClientProvider>
  );
}
