import { useEffect, useState } from "react";
import { CheckCircle2, MessageCircle, SkipForward } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

// ---------------------------------------------------------------------------
// Cobrança do contador em sequência
// ---------------------------------------------------------------------------
// O WhatsApp só abre a partir de um clique (bloqueio de pop-up), então a fila anda um contador por
// clique: abre a conversa com a mensagem pronta, registra o lembrete e marca o próximo contato.

export type CobrancaRow = {
  id: string;
  client_name: string;
  status: string;
  token_expires_at?: string | null;
  form_data?: Record<string, unknown> | null;
};

/** Nome e telefone do contador, quando ele já começou a preencher o formulário. */
export function contadorContato(row: CobrancaRow): { nome?: string; telefone?: string } {
  const emp = (row.form_data?.empresa_global ?? {}) as Record<string, unknown>;
  const nome = typeof emp.contador_nome === "string" ? emp.contador_nome.trim() : "";
  const tel =
    typeof emp.contador_telefone === "string" ? emp.contador_telefone.replace(/\D/g, "") : "";
  return {
    nome: nome ? nome.split(/\s+/)[0] : undefined,
    // DDD + número (10 ou 11 dígitos) vira 55 + número; o resto não é confiável para o wa.me.
    telefone:
      tel.length === 10 || tel.length === 11
        ? `55${tel}`
        : tel.length >= 12 && tel.startsWith("55")
          ? tel
          : undefined,
  };
}

/** Máscara de telefone enquanto digita: "(11) 90000-0000". */
export function formatTelefone(v: string) {
  let d = v.replace(/\D/g, "");
  if (d.length > 11 && d.startsWith("55")) d = d.slice(2);
  d = d.slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : "";
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

/** Telefone com DDD válido (10 ou 11 dígitos)? */
export function telefoneValido(v: string) {
  const d = v.replace(/\D/g, "");
  return d.length === 10 || d.length === 11;
}

export function linkExpirado(row: CobrancaRow) {
  return !!row.token_expires_at && new Date(row.token_expires_at).getTime() <= Date.now();
}

export function cobrancaText(row: CobrancaRow, url: string) {
  const { nome } = contadorContato(row);
  const ola = nome ? `Olá, ${nome}! Tudo bem?` : "Olá! Tudo bem?";
  if (row.status === "em_andamento") {
    return `${ola} A parametrização fiscal do cliente ${row.client_name} ficou pela metade. O que você já preencheu está salvo: é só continuar de onde parou. ${url}`;
  }
  return `${ola} Estamos aguardando a parametrização fiscal do cliente ${row.client_name} para seguir com a implantação. Pode ser preenchida pelo celular: ${url}`;
}

export function CobrancaDialog<T extends CobrancaRow>({
  open,
  queue,
  stalledDays,
  previewUrl,
  onSend,
  onClose,
}: {
  open: boolean;
  /** Fila congelada ao abrir (o quadro atualiza a cada 2 s; a ordem não pode mudar no meio). */
  queue: T[];
  stalledDays: (r: T) => number | null;
  previewUrl: (r: T) => string;
  /** Abre o WhatsApp, registra o lembrete e marca o próximo contato. Rejeita se falhar. */
  /** `telefone`: digitado agora na fila (contador sem número); a página salva no processo. */
  onSend: (r: T, telefone?: string) => Promise<void>;
  onClose: () => void;
}) {
  const [i, setI] = useState(0);
  const [sent, setSent] = useState(0);
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [tel, setTel] = useState("");

  useEffect(() => {
    if (open) {
      setI(0);
      setSent(0);
      setErro(null);
    }
  }, [open]);

  const atual = queue[i];
  const fim = i >= queue.length;

  async function enviar() {
    if (!atual) return;
    if (tel && !telefoneValido(tel)) {
      setErro(
        "WhatsApp incompleto: informe DDD + número, ou apague o campo para escolher o contato no WhatsApp.",
      );
      return;
    }
    setBusy(true);
    setErro(null);
    try {
      await onSend(atual, tel || undefined);
      setSent((n) => n + 1);
      setTel("");
      setI((n) => n + 1);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível abrir a cobrança.");
    } finally {
      setBusy(false);
    }
  }

  const contato = atual ? contadorContato(atual) : {};
  const dias = atual ? stalledDays(atual) : null;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Cobrar contadores</DialogTitle>
          <DialogDescription>
            {fim
              ? "Fila concluída."
              : `${i + 1} de ${queue.length} · cada clique abre o WhatsApp com a mensagem pronta.`}
          </DialogDescription>
        </DialogHeader>

        {fim ? (
          <div className="flex flex-col items-center gap-2 py-6 text-center">
            <CheckCircle2 className="h-8 w-8 text-(--sc-green)" />
            <p className="text-sm font-medium">
              {sent} contador{sent === 1 ? "" : "es"} cobrado{sent === 1 ? "" : "s"}
            </p>
            <p className="text-xs text-muted-foreground">
              Quem não responder volta para esta fila em 2 dias, no "Hoje".
            </p>
          </div>
        ) : (
          atual && (
            <div className="space-y-3">
              <div>
                <p className="font-semibold leading-snug">{atual.client_name}</p>
                <p className="text-xs text-muted-foreground">
                  {atual.status === "em_andamento"
                    ? "Parou no meio do formulário"
                    : "Ainda não abriu o link"}
                  {dias !== null ? ` · há ${dias} dia${dias === 1 ? "" : "s"}` : ""}
                  {contato.telefone
                    ? " · abre direto na conversa do contador"
                    : " · sem telefone: escolha o contato no WhatsApp"}
                </p>
              </div>
              <div className="rounded-lg border bg-muted/40 p-3 text-sm leading-relaxed whitespace-pre-wrap break-words">
                {cobrancaText(atual, previewUrl(atual))}
              </div>
              {linkExpirado(atual) && (
                <p className="text-xs text-(--sc-yellow)">
                  O link deste processo expirou: um link novo será gerado ao enviar.
                </p>
              )}
              {!contato.telefone && (
                <div className="space-y-1">
                  <Input
                    aria-label="WhatsApp do contador"
                    inputMode="tel"
                    placeholder="WhatsApp do contador: (11) 90000-0000"
                    value={tel}
                    onChange={(e) => setTel(formatTelefone(e.target.value))}
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Fica salvo no processo: as próximas cobranças já abrem na conversa dele. Deixe
                    vazio para escolher o contato no WhatsApp.
                  </p>
                </div>
              )}
              {erro && <p className="text-xs text-(--sc-red)">{erro}</p>}
            </div>
          )
        )}

        <DialogFooter className="gap-2">
          {fim ? (
            <Button onClick={onClose}>Fechar</Button>
          ) : (
            <>
              <Button variant="ghost" onClick={onClose}>
                Parar
              </Button>
              <Button
                variant="outline"
                className="gap-1.5"
                disabled={busy}
                onClick={() => {
                  setTel("");
                  setErro(null);
                  setI((n) => n + 1);
                }}
              >
                <SkipForward className="h-4 w-4" /> Pular
              </Button>
              <Button className="gap-1.5" disabled={busy} onClick={enviar}>
                <MessageCircle className="h-4 w-4" />{" "}
                {busy ? "Abrindo..." : "Abrir WhatsApp e marcar cobrado"}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
