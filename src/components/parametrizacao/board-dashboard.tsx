import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipProps,
} from "recharts";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Hourglass,
  Layers,
  Moon,
  PencilLine,
  Sun,
  Timer,
} from "lucide-react";

import "./board-theme.css";

// ---------------------------------------------------------------------------
// Tema do quadro (claro padrão / escuro opcional), salvo no navegador
// ---------------------------------------------------------------------------

export type BoardTheme = "light" | "dark";
const THEME_KEY = "sc-board-theme";

function readTheme(): BoardTheme {
  try {
    return localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

/**
 * Aplica o tema enquanto a página do quadro está montada (classes no <html>, para que
 * diálogos e menus em portal também sigam o tema). Ao sair da página, tudo é removido.
 */
export function useBoardTheme() {
  const [theme, setTheme] = useState<BoardTheme>(readTheme);
  const switchTimer = useRef<number | undefined>(undefined);

  useLayoutEffect(() => {
    const html = document.documentElement;
    html.classList.add("sc-board");
    html.classList.toggle("sc-board-dark", theme === "dark");
    html.classList.toggle("dark", theme === "dark");
  }, [theme]);

  useEffect(
    () => () => {
      window.clearTimeout(switchTimer.current);
      document.documentElement.classList.remove(
        "sc-board",
        "sc-board-dark",
        "sc-board-switching",
        "dark",
      );
    },
    [],
  );

  function toggle() {
    const next: BoardTheme = theme === "dark" ? "light" : "dark";
    const html = document.documentElement;
    html.classList.add("sc-board-switching");
    window.clearTimeout(switchTimer.current);
    switchTimer.current = window.setTimeout(() => html.classList.remove("sc-board-switching"), 450);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // sem armazenamento: vale só nesta visita
    }
    setTheme(next);
  }

  return { theme, toggle };
}

export function ThemeToggle({ theme, onToggle }: { theme: BoardTheme; onToggle: () => void }) {
  const dark = theme === "dark";
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={dark}
      aria-label={dark ? "Mudar para tema claro" : "Mudar para tema escuro"}
      title={dark ? "Mudar para tema claro" : "Mudar para tema escuro"}
      className="inline-flex h-9 items-center gap-2 rounded-md border bg-card px-3 text-sm font-medium transition-colors duration-200 hover:border-primary/50 hover:text-(--sc-highlight) focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {dark ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
      {dark ? "Escuro" : "Claro"}
    </button>
  );
}

// ---------------------------------------------------------------------------
// Animações
// ---------------------------------------------------------------------------

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true
  );
}

/** Contagem animada (count-up) até `target`; anima de novo quando o valor muda. */
function useCountUp(target: number, duration = 800) {
  const [value, setValue] = useState(prefersReducedMotion() ? target : 0);
  const fromRef = useRef(value);

  useEffect(() => {
    if (prefersReducedMotion()) {
      fromRef.current = target;
      setValue(target);
      return;
    }
    const from = fromRef.current;
    if (from === target) return;
    let start: number | undefined;
    let raf = 0;
    const step = (ts: number) => {
      if (start === undefined) start = ts;
      const p = Math.min(1, (ts - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      const v = from + (target - from) * eased;
      fromRef.current = v;
      setValue(v);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    // Garantia: termina no valor exato mesmo se o navegador pausar quadros (aba em segundo plano).
    const done = window.setTimeout(() => {
      cancelAnimationFrame(raf);
      fromRef.current = target;
      setValue(target);
    }, duration + 150);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(done);
    };
  }, [target, duration]);

  return value;
}

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------

export type DashRow = {
  id: string;
  client_name: string;
  status: string;
  created_at: string;
  updated_at: string;
  completed_at?: string | null;
};

export type DashCounter = { days: number; level: "normal" | "warn" | "late" } | null;

export type DashKey =
  "total" | "pendente" | "em_andamento" | "concluido" | "atrasados" | "media" | "critico";

type DashboardProps<R extends DashRow> = {
  /** Todos os processos do quadro (os números não mudam com o filtro). */
  rows: R[];
  /** Processos visíveis com o filtro atual (o gráfico acompanha o filtro). */
  visibleRows: R[];
  counterOf: (row: R) => DashCounter;
  activeKeys: DashKey[];
  onSelect: (key: DashKey, critical?: R) => void;
};

const nf1 = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

export function BoardDashboard<R extends DashRow>({
  rows,
  visibleRows,
  counterOf,
  activeKeys,
  onSelect,
}: DashboardProps<R>) {
  const stats = useMemo(() => {
    let pendente = 0;
    let andamento = 0;
    let concluido = 0;
    let atrasados = 0;
    const levou: number[] = [];
    let critical: { row: R; days: number } | null = null;
    for (const r of rows) {
      const c = counterOf(r);
      if (r.status === "concluido") {
        concluido++;
        if (c) levou.push(c.days);
      } else {
        if (r.status === "em_andamento") andamento++;
        else pendente++;
        if (c?.level === "late") atrasados++;
        if (r.status !== "em_andamento" && c && (!critical || c.days > critical.days)) {
          critical = { row: r, days: c.days };
        }
      }
    }
    const media = levou.length ? levou.reduce((a, b) => a + b, 0) / levou.length : null;
    return { total: rows.length, pendente, andamento, concluido, atrasados, media, critical };
  }, [rows, counterOf]);

  const is = (k: DashKey) => activeKeys.includes(k);
  const crit = stats.critical as { row: R; days: number } | null;

  return (
    <section aria-label="Resumo do quadro" className="space-y-3">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-7 gap-3">
        <KpiCard
          label="Total de processos"
          icon={Layers}
          value={stats.total}
          active={is("total")}
          onClick={() => onSelect("total")}
        />
        <KpiCard
          label="Aguardando Contador"
          icon={Hourglass}
          value={stats.pendente}
          active={is("pendente")}
          onClick={() => onSelect("pendente")}
        />
        <KpiCard
          label="Em Preenchimento"
          icon={PencilLine}
          value={stats.andamento}
          active={is("em_andamento")}
          onClick={() => onSelect("em_andamento")}
        />
        <KpiCard
          label="Concluídos"
          icon={CheckCircle2}
          value={stats.concluido}
          active={is("concluido")}
          onClick={() => onSelect("concluido")}
        />
        <KpiCard
          label="Atrasados (3+ dias)"
          icon={AlertTriangle}
          value={stats.atrasados}
          tone="danger"
          active={is("atrasados")}
          onClick={() => onSelect("atrasados")}
        />
        <KpiCard
          label="Tempo médio até concluir"
          icon={Timer}
          value={stats.media}
          decimals={1}
          suffix={stats.media === null ? undefined : stats.media === 1 ? "dia" : "dias"}
          empty="—"
          hint={stats.media === null ? "Nenhum concluído" : undefined}
          active={is("media")}
          onClick={() => onSelect("media")}
        />
        <KpiCard
          label="Mais crítico"
          icon={Clock}
          value={crit ? crit.days : null}
          suffix={crit ? (crit.days === 1 ? "dia" : "dias") : undefined}
          prefix={crit ? "há" : undefined}
          empty="—"
          hint={crit ? crit.row.client_name : "Ninguém aguardando"}
          tone={crit && crit.days >= 3 ? "danger" : undefined}
          active={is("critico")}
          onClick={crit ? () => onSelect("critico", crit.row) : undefined}
          className="col-span-2 sm:col-span-3 lg:col-span-2 2xl:col-span-1"
        />
      </div>
      <FlowChart rows={visibleRows} />
    </section>
  );
}

function KpiCard({
  label,
  icon: Icon,
  value,
  decimals = 0,
  prefix,
  suffix,
  empty = "0",
  hint,
  tone,
  active,
  onClick,
  className = "",
}: {
  label: string;
  icon: typeof Layers;
  value: number | null;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  empty?: string;
  hint?: string;
  tone?: "danger";
  active?: boolean;
  onClick?: () => void;
  className?: string;
}) {
  const animated = useCountUp(value ?? 0);
  const shown =
    value === null ? empty : decimals > 0 ? nf1.format(animated) : String(Math.round(animated));
  const danger = tone === "danger";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      aria-pressed={active}
      data-kpi={label}
      className={`sc-glass group relative min-w-0 rounded-xl border p-3.5 text-left transition-all duration-300 ease-out enabled:hover:-translate-y-0.5 enabled:hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default ${
        active ? "border-primary ring-1 ring-primary/60" : ""
      } ${danger && value ? "border-(--sc-red)/50" : ""} ${className}`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase leading-snug tracking-wider min-h-[2.6em] lg:min-h-0 text-muted-foreground">
          {label}
        </span>
        <Icon
          className={`h-3.5 w-3.5 shrink-0 transition-colors duration-300 ${
            danger && value ? "text-(--sc-red)" : "text-(--sc-highlight)"
          }`}
        />
      </div>
      <div className="mt-2 flex items-baseline gap-1.5 min-w-0">
        {prefix && <span className="text-xs text-muted-foreground">{prefix}</span>}
        <span
          className={`text-3xl font-semibold leading-none tabular-nums ${
            danger && value ? "text-(--sc-red)" : "sc-number"
          }`}
        >
          {shown}
        </span>
        {suffix && <span className="text-xs text-muted-foreground">{suffix}</span>}
      </div>
      {hint && <p className="mt-1.5 truncate text-[11px] text-muted-foreground">{hint}</p>}
    </button>
  );
}

// ---------------------------------------------------------------------------
// Gráfico: processos criados vs concluídos (últimos 30 dias)
// ---------------------------------------------------------------------------

const DAYS = 30;

function dayKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

type Point = {
  key: string;
  label: string;
  /** Quantidades do dia (mostradas no tooltip). */
  criados: number;
  concluidos: number;
  /** Acumulado no período (desenhado no gráfico: curvas suaves, sem picos dia a dia). */
  accCriados: number;
  accConcluidos: number;
};

function buildSeries(rows: DashRow[], now: number): Point[] {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const points: Point[] = [];
  const index = new Map<string, Point>();
  for (let i = DAYS - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const p = {
      key: dayKey(d),
      label: d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }),
      criados: 0,
      concluidos: 0,
      accCriados: 0,
      accConcluidos: 0,
    };
    points.push(p);
    index.set(p.key, p);
  }
  for (const r of rows) {
    const created = new Date(r.created_at);
    if (!Number.isNaN(created.getTime())) {
      const p = index.get(dayKey(created));
      if (p) p.criados++;
    }
    if (r.status === "concluido") {
      const done = new Date(r.completed_at ?? r.updated_at);
      if (!Number.isNaN(done.getTime())) {
        const p = index.get(dayKey(done));
        if (p) p.concluidos++;
      }
    }
  }
  let accC = 0;
  let accD = 0;
  for (const p of points) {
    accC += p.criados;
    accD += p.concluidos;
    p.accCriados = accC;
    p.accConcluidos = accD;
  }
  return points;
}

function ChartTooltip({ active, payload }: TooltipProps<number, string>) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload as Point;
  return (
    <div className="sc-glass rounded-lg border px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-semibold text-foreground">{p.label}</p>
      <p className="flex items-center gap-2 text-foreground">
        <span className="h-2 w-2 rounded-full bg-(--sc-series-created)" /> Criados no dia:{" "}
        <span className="font-semibold tabular-nums">{p.criados}</span>
        <span className="text-muted-foreground">(acumulado {p.accCriados})</span>
      </p>
      <p className="flex items-center gap-2 text-foreground">
        <span className="h-2 w-2 rounded-full bg-(--sc-series-done)" /> Concluídos no dia:{" "}
        <span className="font-semibold tabular-nums">{p.concluidos}</span>
        <span className="text-muted-foreground">(acumulado {p.accConcluidos})</span>
      </p>
    </div>
  );
}

function FlowChart({ rows }: { rows: DashRow[] }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);
  const data = useMemo(() => buildSeries(rows, now), [rows, now]);
  const last = data[data.length - 1];
  const totals = { criados: last?.accCriados ?? 0, concluidos: last?.accConcluidos ?? 0 };
  const animate = !prefersReducedMotion();

  return (
    <div className="sc-glass rounded-xl border p-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div>
          <h2 className="text-sm font-semibold">Processos criados vs concluídos</h2>
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
            Últimos 30 dias · acumulado no período · acompanha o filtro
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs" aria-label="Legenda">
          <span className="inline-flex items-center gap-1.5 text-foreground">
            <span className="h-0.5 w-4 rounded-full bg-(--sc-series-created)" /> Criados
            <span className="font-semibold tabular-nums">{totals.criados}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-foreground">
            <span className="h-0.5 w-4 rounded-full bg-(--sc-series-done)" /> Concluídos
            <span className="font-semibold tabular-nums">{totals.concluidos}</span>
          </span>
        </div>
      </div>
      <div className="mt-3 h-56 w-full min-w-0" data-chart="criados-vs-concluidos">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
            <defs>
              <linearGradient id="sc-grad-created" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--sc-series-created)" stopOpacity={0.32} />
                <stop offset="100%" stopColor="var(--sc-series-created)" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="sc-grad-done" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--sc-series-done)" stopOpacity={0.28} />
                <stop offset="100%" stopColor="var(--sc-series-done)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              interval="preserveStartEnd"
              minTickGap={24}
              tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            />
            <YAxis
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              width={40}
              tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            />
            <Tooltip
              content={<ChartTooltip />}
              cursor={{ stroke: "var(--muted-foreground)", strokeOpacity: 0.4, strokeWidth: 1 }}
            />
            <Area
              type="monotone"
              dataKey="accCriados"
              name="Criados"
              stroke="var(--sc-series-created)"
              strokeWidth={2}
              fill="url(#sc-grad-created)"
              activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--card)" }}
              dot={false}
              isAnimationActive={animate}
              animationDuration={900}
              animationEasing="ease-in-out"
            />
            <Area
              type="monotone"
              dataKey="accConcluidos"
              name="Concluídos"
              stroke="var(--sc-series-done)"
              strokeWidth={2}
              fill="url(#sc-grad-done)"
              activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--card)" }}
              dot={false}
              isAnimationActive={animate}
              animationDuration={900}
              animationEasing="ease-in-out"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
