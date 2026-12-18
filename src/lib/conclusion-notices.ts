// Estado (no navegador) dos avisos de "contador concluiu a parametrização".
//
// - "avisado até": horário (do servidor) da última conclusão já avisada. Serve para não repetir aviso,
//   nem entre abas, e para avisar ao abrir o sistema o que foi concluído enquanto ele estava fechado.
// - "visto até" + ids vistos: o que conta como "novo" no sino e no quadro.
// Tudo usa completed_at, que só é gravado quando o CONTADOR conclui pelo link (edição interna não avisa).
import { useSyncExternalStore } from "react";

const NOTIFIED_KEY = "sc-param-concluidos-avisado-ate";
const SEEN_KEY = "sc-param-concluidos-visto-ate";
const SEEN_IDS_KEY = "sc-param-concluidos-vistos";
const PREFS_KEY = "sc-param-avisos-prefs";
const EVENT = "sc-conclusion-notices";

export type ConcludedRow = {
  id: string;
  client_name: string;
  status: string;
  completed_at?: string | null;
};

export type NoticePrefs = { sound: boolean; desktop: boolean };
const DEFAULT_PREFS: NoticePrefs = { sound: true, desktop: true };

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // modo privado/cota cheia: os avisos seguem funcionando só nesta aba
  }
  window.dispatchEvent(new Event(EVENT));
}

export function completedAt(r: ConcludedRow): number {
  const t = r.completed_at ? Date.parse(r.completed_at) : NaN;
  return Number.isFinite(t) ? t : 0;
}

/** Conclusões feitas pelo contador, da mais recente para a mais antiga. */
export function concludedByContador(rows: readonly ConcludedRow[]): ConcludedRow[] {
  return rows
    .filter((r) => r.status === "concluido" && completedAt(r) > 0)
    .sort((a, b) => completedAt(b) - completedAt(a));
}

/**
 * Devolve as conclusões ainda não avisadas e já avança o cursor.
 * Na primeira vez neste navegador só marca o ponto de partida (não despeja o histórico inteiro).
 */
export function takeNewConclusions(rows: readonly ConcludedRow[]): ConcludedRow[] {
  const done = concludedByContador(rows);
  const latest = done.length ? completedAt(done[0]) : 0;
  const saved = read(NOTIFIED_KEY);
  if (saved === null) {
    const base = new Date(latest || Date.now()).toISOString();
    write(NOTIFIED_KEY, base);
    if (read(SEEN_KEY) === null) write(SEEN_KEY, base);
    return [];
  }
  const since = Date.parse(saved) || 0;
  const fresh = done.filter((r) => completedAt(r) > since);
  if (fresh.length) write(NOTIFIED_KEY, new Date(completedAt(fresh[0])).toISOString());
  return fresh;
}

// ---- "Novo" (sino e quadro) ----

function snapshotSeen(): string {
  return `${read(SEEN_KEY) ?? ""}|${read(SEEN_IDS_KEY) ?? ""}`;
}
function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

/** Função que diz se uma conclusão ainda é "nova" para esta pessoa. */
export function useIsUnread(): (r: ConcludedRow) => boolean {
  const snap = useSyncExternalStore(subscribe, snapshotSeen, () => "|");
  const [seenAt, idsRaw] = snap.split("|");
  const seenUntil = seenAt ? Date.parse(seenAt) || 0 : Number.POSITIVE_INFINITY;
  const ids = new Set(idsRaw ? idsRaw.split(",") : []);
  return (r) => r.status === "concluido" && completedAt(r) > seenUntil && !ids.has(r.id);
}

export function markConclusionSeen(id: string) {
  const ids = new Set((read(SEEN_IDS_KEY) ?? "").split(",").filter(Boolean));
  if (ids.has(id)) return;
  ids.add(id);
  // guarda só os mais recentes para a lista não crescer para sempre
  write(SEEN_IDS_KEY, [...ids].slice(-200).join(","));
}

export function markAllConclusionsSeen(rows: readonly ConcludedRow[]) {
  const done = concludedByContador(rows);
  const latest = done.length ? completedAt(done[0]) : Date.now();
  write(SEEN_KEY, new Date(latest).toISOString());
  write(SEEN_IDS_KEY, "");
}

// ---- Preferências ----

function snapshotPrefs(): string {
  return read(PREFS_KEY) ?? "";
}
export function useNoticePrefs(): NoticePrefs {
  const raw = useSyncExternalStore(subscribe, snapshotPrefs, () => "");
  return getNoticePrefs(raw);
}
export function getNoticePrefs(raw = snapshotPrefs()): NoticePrefs {
  try {
    return { ...DEFAULT_PREFS, ...(raw ? (JSON.parse(raw) as Partial<NoticePrefs>) : {}) };
  } catch {
    return DEFAULT_PREFS;
  }
}
export function setNoticePrefs(patch: Partial<NoticePrefs>) {
  write(PREFS_KEY, JSON.stringify({ ...getNoticePrefs(), ...patch }));
}

// ---- Abrir um processo vindo do sino/notificação ----

// Fica no sessionStorage (e não numa variável) para sobreviver à troca de página e a recarregamentos.
const OPEN_KEY = "sc-param-abrir";
export type OpenIntent = "ver" | "agendar";
export function requestOpenParameterization(id: string, intent: OpenIntent = "ver") {
  try {
    sessionStorage.setItem(OPEN_KEY, `${intent}:${id}`);
  } catch {
    // sem sessionStorage: só navega para o quadro
  }
  window.dispatchEvent(new Event(EVENT));
}
/** Consome o pedido (uma vez só). */
export function takeOpenRequest(): { id: string; intent: OpenIntent } | null {
  try {
    const raw = sessionStorage.getItem(OPEN_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(OPEN_KEY);
    const [intent, id] = raw.includes(":") ? raw.split(":", 2) : ["ver", raw];
    return { id, intent: intent === "agendar" ? "agendar" : "ver" };
  } catch {
    return null;
  }
}
export function subscribeNotices(cb: () => void) {
  return subscribe(cb);
}
