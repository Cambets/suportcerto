import { cn } from "@/lib/utils";

/**
 * Wordmark Syngular com a versão certa para cada tema: nome escuro no tema claro e
 * nome branco no tema escuro (classe `dark` no <html>, colocada pelo Quadro de Parametrização).
 * As duas imagens ficam no HTML e o CSS mostra só uma, então não pisca na troca de tema.
 */
export function SyngularWordmark({ className }: { className?: string }) {
  return (
    <>
      <img
        src="/syngular-wordmark-dark.png"
        alt="Syngular"
        width={1514}
        height={333}
        className={cn("block w-auto dark:hidden", className)}
      />
      <img
        src="/syngular-wordmark-white.png"
        alt="Syngular"
        width={1514}
        height={333}
        className={cn("hidden w-auto dark:block", className)}
      />
    </>
  );
}
