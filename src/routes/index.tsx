import { createFileRoute, redirect } from "@tanstack/react-router";

// A home não tem conteúdo próprio: redireciona para /login já na resposta do servidor
// (sem depender de JavaScript e sem tela vazia "Carregando..."). Quem já está identificado
// continua a partir da /login ("Continuar como …").
export const Route = createFileRoute("/")({
  beforeLoad: () => {
    throw redirect({ to: "/login", replace: true });
  },
});
