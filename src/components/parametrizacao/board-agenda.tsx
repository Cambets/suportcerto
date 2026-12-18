import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  GraduationCap,
  Phone,
  Sun,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// ---------------------------------------------------------------------------
// Etapas do quadro
// ---------------------------------------------------------------------------
// O banco só tem 3 status (pendente, em_andamento, concluido). Depois que o contador conclui, a
// etapa sai do checklist de implantação: configuração (certificado, numeração, regras) e depois
// treinamento. Assim o card anda sozinho conforme a equipe marca o checklist.

export type AgendaRow = {
  id: string;
  client_name: string;
  status: string;
  implantation_checklist?: Partial<Record<string, boolean>>;
  implanted_at?: string | null;
  due_date?: string | null;
  next_contact_on?: string | null;
  next_contact_note?: string | null;
  training_at?: string | null;
  /** Quem da equipe vai dar o treinamento (texto livre). */
  training_by?: string | null;
  completed_at?: string | null;
  updated_at?: string;
};

/**
 * Processo que acabou de ser concluído pelo contador e ainda não tem treinamento marcado.
 * Janela de 30 dias para não encher o painel com processos antigos (de antes da agenda existir).
 */
export function needsTrainingDate(row: AgendaRow, today: string): boolean {
  if (row.status !== "concluido" || row.implanted_at || row.training_at) return false;
  if (row.implantation_checklist?.cliente) return false;
  const done = row.completed_at ?? row.updated_at;
  if (!done) return false;
  return daysUntil(localDay(new Date(done)), today) >= -30;
}

export type Stage = "aguardando" | "preenchendo" | "configurar" | "treinamento" | "implantado";

/** Itens do checklist que formam a etapa "Configurar no sistema". O item "cliente" é o treinamento. */
export const CONFIG_ITEMS = ["certificado", "numeracao", "regras"] as const;

export function boardStage(row: AgendaRow): Stage {
  if (row.status === "pendente") return "aguardando";
  if (row.status !== "concluido") return "preenchendo";
  if (row.implanted_at) return "implantado";
  const c = row.implantation_checklist ?? {};
  return CONFIG_ITEMS.every((k) => c[k]) ? "treinamento" : "configurar";
}

export const STAGE_META: Record<Stage, { title: string; subtitle: string; dot: string }> = {
  aguardando: {
    title: "Aguardando contador",
    subtitle: "Link enviado, ainda não aberto",
    dot: "bg-(--sc-neutral-dot)",
  },
  preenchendo: {
    title: "Preenchendo",
    subtitle: "Contador começou o formulário",
    dot: "bg-(--sc-yellow)",
  },
  configurar: {
    title: "Concluído pelo contador",
    subtitle: "Formulário chegou: certificado, numeração e regras",
    dot: "bg-primary",
  },
  treinamento: {
    title: "Concluído · sistema configurado",
    subtitle: "Sistema pronto: agendar e treinar o cliente",
    dot: "bg-sky-500",
  },
  implantado: { title: "Implantado", subtitle: "Checklist completo", dot: "bg-(--sc-green)" },
};

// ---------------------------------------------------------------------------
// Datas (dia local, sem fuso: "2026-12-20")
// ---------------------------------------------------------------------------

const DAY_MS = 24 * 60 * 60 * 1000;

export function localDay(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Dias de `today` até `day` (negativo = já passou). */
export function daysUntil(day: string, today: string): number {
  return Math.round((Date.parse(`${day}T12:00:00`) - Date.parse(`${today}T12:00:00`)) / DAY_MS);
}

export function addDays(today: string, n: number) {
  const d = new Date(`${today}T12:00:00`);
  d.setDate(d.getDate() + n);
  return localDay(d);
}

function fmtDay(day: string) {
  const [y, m, d] = day.split("-");
  return `${d}/${m}${y === String(new Date().getFullYear()) ? "" : `/${y}`}`;
}

function fmtTraining(iso: string) {
  const d = new Date(iso);
  const hora = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return `${fmtDay(localDay(d))} ${hora}`;
}

function toDatetimeLocal(iso?: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${localDay(d)}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

const plural = (n: number, s: string) => `${n} ${s}${n === 1 ? "" : "s"}`;

// ---------------------------------------------------------------------------
// Selos de data no card
// ---------------------------------------------------------------------------

type Level = "normal" | "warn" | "late" | "todo";

const LEVEL_CLASSES: Record<Level, string> = {
  normal: "text-muted-foreground bg-muted/40 border-border",
  warn: "text-(--sc-yellow) bg-(--sc-yellow)/10 border-(--sc-yellow)/45",
  late: "text-(--sc-red) bg-(--sc-red)/10 border-(--sc-red)/45",
  todo: "text-primary bg-primary/5 border-dashed border-primary/50",
};

type Chip = { key: string; level: Level; text: string; title: string; Icon: typeof CalendarDays };

/** Selos de prazo, próximo contato e treinamento de um processo. */
export function scheduleChips(row: AgendaRow, today: string): Chip[] {
  const stage = boardStage(row);
  const out: Chip[] = [];
  if (row.due_date && stage !== "implantado") {
    const n = daysUntil(row.due_date, today);
    out.push({
      key: "prazo",
      Icon: CalendarDays,
      level: n <= 0 ? "late" : n <= 2 ? "warn" : "normal",
      text:
        n < 0
          ? `Prazo vencido há ${plural(-n, "dia")}`
          : n === 0
            ? "Prazo é hoje"
            : n <= 2
              ? `Prazo em ${plural(n, "dia")}`
              : `Prazo ${fmtDay(row.due_date)}`,
      title: `Prazo de entrega combinado: ${fmtDay(row.due_date)}`,
    });
  }
  if (row.next_contact_on && stage !== "implantado") {
    const n = daysUntil(row.next_contact_on, today);
    out.push({
      key: "contato",
      Icon: Phone,
      level: n < 0 ? "late" : n === 0 ? "warn" : "normal",
      text:
        n < 0
          ? `Cobrar (atrasado ${plural(-n, "dia")})`
          : n === 0
            ? "Cobrar hoje"
            : `Contato ${fmtDay(row.next_contact_on)}`,
      title: `Próximo contato: ${fmtDay(row.next_contact_on)}${row.next_contact_note ? ` · ${row.next_contact_note}` : ""}`,
    });
  }
  const treinado = !!row.implantation_checklist?.cliente;
  if (row.training_at && !treinado) {
    const day = localDay(new Date(row.training_at));
    const n = daysUntil(day, today);
    out.push({
      key: "treino",
      Icon: GraduationCap,
      level: n < 0 ? "late" : n === 0 ? "warn" : "normal",
      text:
        (n < 0
          ? `Treinamento era ${fmtDay(day)}: marcar feito?`
          : n === 0
            ? `Treinamento hoje ${fmtTraining(row.training_at).split(" ")[1]}`
            : `Treinamento ${fmtTraining(row.training_at)}`) +
        (row.training_by ? ` · ${row.training_by}` : ""),
      title:
        n < 0
          ? 'A data passou e o item "Treinamento com o cliente" do checklist não foi marcado.'
          : `Treinamento marcado para ${fmtTraining(row.training_at)}`,
    });
  } else if (needsTrainingDate(row, today)) {
    out.push({
      key: "treino",
      Icon: GraduationCap,
      level: "todo",
      text: "Agendar treinamento",
      title: "O contador concluiu: combine o treinamento com o cliente e marque a data.",
    });
  }
  return out;
}

export function ScheduleChips({
  row,
  today,
  onOpen,
}: {
  row: AgendaRow;
  today: string;
  onOpen: () => void;
}) {
  const chips = scheduleChips(row, today);
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {chips.map(({ key, level, text, title, Icon }) => (
        <button
          key={key}
          type="button"
          onClick={onOpen}
          title={`${title}. Clique para alterar.`}
          className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium hover:brightness-95 ${LEVEL_CLASSES[level]}`}
        >
          <Icon className="h-3 w-3" /> {text}
        </button>
      ))}
      {chips.length === 0 && boardStage(row) !== "implantado" && (
        <button
          type="button"
          onClick={onOpen}
          className="inline-flex items-center gap-1 rounded-md border border-dashed px-1.5 py-0.5 text-[11px] text-muted-foreground hover:text-foreground"
        >
          <CalendarClock className="h-3 w-3" /> Definir datas
        </button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Ordem dos cards dentro da coluna
// ---------------------------------------------------------------------------

/**
 * Quanto menor, mais para o topo da coluna.
 * O que está vencido (prazo, cobrança, treinamento que passou) sobe; depois o que vence logo.
 */
export function urgencyScore(row: AgendaRow, today: string, stalledDays: number | null): number {
  // TODO(human): definir a prioridade. Hoje: a data mais próxima (prazo, contato ou treino) decide,
  // e quem não tem data fica no fim, ordenado por há quanto tempo está parado.
  const datas = [
    row.due_date,
    row.next_contact_on,
    row.training_at ? localDay(new Date(row.training_at)) : null,
  ]
    .filter((d): d is string => !!d)
    .map((d) => daysUntil(d, today));
  if (datas.length > 0) return Math.min(...datas);
  return 1000 - (stalledDays ?? 0);
}

// ---------------------------------------------------------------------------
// Painel "Hoje"
// ---------------------------------------------------------------------------

type TodayKind = "prazo" | "cobrar" | "treino" | "agendar" | "parado";

const TODAY_META: Record<TodayKind, { label: string; Icon: typeof CalendarDays; level: Level }> = {
  prazo: { label: "Prazo vencido ou hoje", Icon: AlertTriangle, level: "late" },
  cobrar: { label: "Cobrar hoje", Icon: Phone, level: "warn" },
  treino: { label: "Treinamentos", Icon: GraduationCap, level: "warn" },
  agendar: { label: "Agendar treinamento", Icon: CalendarCheck, level: "todo" },
  parado: { label: "Parados sem data de retorno", Icon: CalendarClock, level: "late" },
};

type TodayItem = { kind: TodayKind; row: AgendaRow; text: string };

export function todayItems(
  rows: AgendaRow[],
  today: string,
  stalledDays: (r: AgendaRow) => number | null,
): TodayItem[] {
  const items: TodayItem[] = [];
  for (const r of rows) {
    const stage = boardStage(r);
    if (stage === "implantado") continue;
    if (r.due_date && daysUntil(r.due_date, today) <= 0) {
      const n = daysUntil(r.due_date, today);
      items.push({
        kind: "prazo",
        row: r,
        text: n === 0 ? "prazo hoje" : `vencido há ${plural(-n, "dia")}`,
      });
    }
    if (r.next_contact_on && daysUntil(r.next_contact_on, today) <= 0) {
      items.push({ kind: "cobrar", row: r, text: r.next_contact_note || "cobrar retorno" });
    }
    if (r.training_at && !r.implantation_checklist?.cliente) {
      const n = daysUntil(localDay(new Date(r.training_at)), today);
      if (n <= 0)
        items.push({
          kind: "treino",
          row: r,
          text:
            n === 0 ? `hoje ${fmtTraining(r.training_at).split(" ")[1]}` : "passou: marcar feito?",
        });
    }
    if (needsTrainingDate(r, today)) items.push({ kind: "agendar", row: r, text: "sem data" });
    // Card parado há 3+ dias nas etapas do contador e sem próximo contato marcado
    // (se houver contato marcado, ele já aparece em "Cobrar hoje" no dia certo).
    const dias = stalledDays(r);
    // Só se o processo ainda não entrou no painel por outro motivo (ex.: prazo vencido): um aviso basta.
    const jaListado = items.some((i) => i.row.id === r.id);
    if (
      (stage === "aguardando" || stage === "preenchendo") &&
      dias !== null &&
      dias >= 3 &&
      !r.next_contact_on &&
      !jaListado
    ) {
      items.push({ kind: "parado", row: r, text: `parado há ${plural(dias, "dia")}` });
    }
  }
  return items;
}

export function TodayPanel({
  rows,
  today,
  stalledDays,
  onOpen,
  cobrarCount = 0,
  onCobrar,
}: {
  rows: AgendaRow[];
  today: string;
  stalledDays: (r: AgendaRow) => number | null;
  onOpen: (row: AgendaRow) => void;
  /** Contadores na fila de cobrança (parados 2+ dias, sem retorno marcado para depois de hoje). */
  cobrarCount?: number;
  onCobrar?: () => void;
}) {
  const items = useMemo(() => todayItems(rows, today, stalledDays), [rows, today, stalledDays]);
  const [kind, setKind] = useState<TodayKind | "all">("all");
  const [expanded, setExpanded] = useState(false);
  const counts = useMemo(() => {
    const c: Partial<Record<TodayKind, number>> = {};
    for (const i of items) c[i.kind] = (c[i.kind] ?? 0) + 1;
    return c;
  }, [items]);
  const visible = kind === "all" ? items : items.filter((i) => i.kind === kind);
  const LIMIT = 10;
  const shown = expanded ? visible : visible.slice(0, LIMIT);

  return (
    <section
      className="sc-glass rounded-xl border bg-card/60 p-3 space-y-2.5"
      aria-label="O que fazer hoje"
    >
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold">
          <Sun className="h-4 w-4 text-(--sc-yellow)" /> Hoje
        </h2>
        {onCobrar && cobrarCount > 0 && (
          <Button size="sm" className="h-7 gap-1.5 rounded-full px-3 text-xs" onClick={onCobrar}>
            <Phone className="h-3.5 w-3.5" /> Cobrar {cobrarCount} contador
            {cobrarCount === 1 ? "" : "es"} em sequência
          </Button>
        )}
        {items.length === 0 ? (
          <span className="text-xs text-muted-foreground">
            Nada vencendo hoje e nenhum processo parado sem data de retorno.
          </span>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setKind("all")}
              className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${kind === "all" ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground"}`}
            >
              Tudo ({items.length})
            </button>
            {(Object.keys(TODAY_META) as TodayKind[])
              .filter((k) => counts[k])
              .map((k) => {
                const { label, Icon, level } = TODAY_META[k];
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setKind(kind === k ? "all" : k)}
                    aria-pressed={kind === k}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${LEVEL_CLASSES[level]} ${kind === k ? "ring-1 ring-current" : ""}`}
                  >
                    <Icon className="h-3 w-3" /> {counts[k]} {label.toLowerCase()}
                  </button>
                );
              })}
          </>
        )}
      </div>
      {shown.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {shown.map((i) => {
            const { Icon, level } = TODAY_META[i.kind];
            return (
              <li key={`${i.kind}-${i.row.id}`}>
                <button
                  type="button"
                  onClick={() => onOpen(i.row)}
                  className={`inline-flex max-w-[22rem] items-center gap-1.5 rounded-md border px-2 py-1 text-xs hover:brightness-95 ${LEVEL_CLASSES[level]}`}
                  title="Abrir as datas deste processo"
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate font-medium text-foreground">{i.row.client_name}</span>
                  <span className="shrink-0 opacity-80">· {i.text}</span>
                </button>
              </li>
            );
          })}
          {visible.length > LIMIT && (
            <li>
              <button
                type="button"
                onClick={() => setExpanded((e) => !e)}
                className="px-2 py-1 text-xs font-medium text-primary hover:underline"
              >
                {expanded ? "Mostrar menos" : `+${visible.length - LIMIT} mais`}
              </button>
            </li>
          )}
        </ul>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Janela "Datas do processo"
// ---------------------------------------------------------------------------

export type ScheduleValues = {
  due_date: string | null;
  next_contact_on: string | null;
  next_contact_note: string | null;
  training_at: string | null;
  training_by: string | null;
};

/** Mensagem para o cliente escolher horários do treinamento (combinado pelo WhatsApp). */
export function trainingInviteText(clientName: string) {
  return `Olá! A parametrização fiscal da ${clientName} foi concluída e o sistema já está sendo configurado. Vamos agendar o treinamento: quais 2 ou 3 horários ficam bons para você nos próximos dias? (manhã ou tarde)`;
}

export function ScheduleDialog({
  row,
  today,
  onClose,
  onSave,
}: {
  row: AgendaRow | null;
  today: string;
  onClose: () => void;
  onSave: (values: ScheduleValues) => Promise<void>;
}) {
  const [due, setDue] = useState("");
  const [contact, setContact] = useState("");
  const [note, setNote] = useState("");
  const [training, setTraining] = useState("");
  const [trainer, setTrainer] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!row) return;
    setDue(row.due_date ?? "");
    setContact(row.next_contact_on ?? "");
    setNote(row.next_contact_note ?? "");
    setTraining(toDatetimeLocal(row.training_at));
    setTrainer(row.training_by ?? "");
  }, [row]);

  const stage = row ? boardStage(row) : null;
  const quick = [
    { label: "Amanhã", days: 1 },
    { label: "+3 dias", days: 3 },
    { label: "+7 dias", days: 7 },
  ];

  async function save() {
    setSaving(true);
    try {
      await onSave({
        due_date: due || null,
        next_contact_on: contact || null,
        next_contact_note: note.trim() || null,
        training_at: training ? new Date(training).toISOString() : null,
        training_by: trainer.trim() || null,
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={!!row} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Datas do processo</DialogTitle>
          <DialogDescription>
            {row?.client_name}
            {stage ? ` · ${STAGE_META[stage].title}` : ""}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-1">
          <div className="space-y-1.5">
            <Label htmlFor="agenda-prazo">Prazo de entrega</Label>
            <Input
              id="agenda-prazo"
              type="date"
              value={due}
              onChange={(e) => setDue(e.target.value)}
            />
            <p className="text-[11px] text-muted-foreground">
              Data combinada com o cliente para estar emitindo. O card fica vermelho no dia.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="agenda-contato">Próximo contato</Label>
            <div className="flex gap-1.5">
              <Input
                id="agenda-contato"
                type="date"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                className="flex-1"
              />
              {quick.map((q) => (
                <Button
                  key={q.days}
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-9 px-2 text-xs"
                  onClick={() => setContact(addDays(today, q.days))}
                >
                  {q.label}
                </Button>
              ))}
            </div>
            <Input
              aria-label="O que fazer no próximo contato"
              placeholder="O que fazer (ex.: cobrar o contador, confirmar o certificado)"
              value={note}
              maxLength={280}
              onChange={(e) => setNote(e.target.value)}
            />
            <p className="text-[11px] text-muted-foreground">
              No dia, o processo aparece em "Hoje" para cobrar.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="agenda-treino">Treinamento com o cliente</Label>
            <Input
              id="agenda-treino"
              type="datetime-local"
              value={training}
              onChange={(e) => setTraining(e.target.value)}
            />
            <Input
              aria-label="Quem vai dar o treinamento"
              placeholder="Quem vai treinar (ex.: Ana)"
              value={trainer}
              maxLength={80}
              onChange={(e) => setTrainer(e.target.value)}
            />
            {row && row.status === "concluido" && !training && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full gap-1.5 text-(--sc-green) hover:text-(--sc-green)"
                onClick={() =>
                  window.open(
                    `https://wa.me/?text=${encodeURIComponent(trainingInviteText(row.client_name))}`,
                    "_blank",
                    "noopener",
                  )
                }
              >
                <Phone className="h-3.5 w-3.5" /> Pedir horários ao cliente pelo WhatsApp
              </Button>
            )}
            <p className="text-[11px] text-muted-foreground">
              Quando o cliente responder, marque aqui. Depois do treinamento, marque "Treinamento
              com o cliente" no checklist de implantação.
            </p>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button disabled={saving} onClick={save}>
            {saving ? "Salvando..." : "Salvar datas"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
