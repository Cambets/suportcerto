// Avisos de "contador concluiu a parametrização" em qualquer página da área interna:
// toast na tela, notificação do Windows (com a aba em segundo plano), som curto,
// contador no título da aba e o sino com a lista de novos concluídos.
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Bell, BellRing, CheckCheck, Volume2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { listParameterizations } from "@/lib/parameterizations.functions";
import {
  type ConcludedRow,
  concludedByContador,
  getNoticePrefs,
  markAllConclusionsSeen,
  markConclusionSeen,
  requestOpenParameterization,
  setNoticePrefs,
  takeNewConclusions,
  useIsUnread,
  useNoticePrefs,
} from "@/lib/conclusion-notices";

const VISIBLE_MS = 10_000;
const HIDDEN_MS = 30_000;

/** Mesma consulta do quadro (mesma chave): os dois compartilham o cache. */
function useConclusionFeed(enabled: boolean) {
  const listFn = useServerFn(listParameterizations);
  const { data } = useQuery({
    queryKey: ["parameterizations"],
    queryFn: () => listFn() as Promise<ConcludedRow[]>,
    enabled,
    refetchInterval: () =>
      typeof document !== "undefined" && document.hidden ? HIDDEN_MS : VISIBLE_MS,
    refetchIntervalInBackground: true,
    retry: false,
  });
  return data ?? [];
}

// ---- som ----
let audioCtx: AudioContext | null = null;
function unlockAudio() {
  try {
    audioCtx ??= new AudioContext();
    if (audioCtx.state === "suspended") void audioCtx.resume();
  } catch {
    // navegador sem Web Audio
  }
}
function chime() {
  const ctx = audioCtx;
  if (!ctx || ctx.state !== "running") return;
  const t0 = ctx.currentTime;
  [880, 1318.5].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    const start = t0 + i * 0.14;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.35);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.4);
  });
}

function desktopSupported() {
  return typeof window !== "undefined" && "Notification" in window;
}

function fmtWhen(iso?: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const hoje = new Date();
  const mesmoDia = d.toDateString() === hoje.toDateString();
  return mesmoDia
    ? `hoje, ${d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`
    : d.toLocaleString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      });
}

export function ConclusionNotifier({ enabled }: { enabled: boolean }) {
  const rows = useConclusionFeed(enabled);
  const navigate = useNavigate();
  const isUnread = useIsUnread();
  const prefs = useNoticePrefs();
  const unread = useMemo(() => concludedByContador(rows).filter(isUnread), [rows, isUnread]);
  const openRef = useRef<(id: string, intent?: "ver" | "agendar") => void>(() => {});
  openRef.current = (id: string, intent: "ver" | "agendar" = "ver") => {
    markConclusionSeen(id);
    requestOpenParameterization(id, intent);
    navigate({ to: "/parametrizacao" });
  };

  // O navegador só deixa tocar som depois de um clique/tecla na página.
  useEffect(() => {
    const once = () => unlockAudio();
    window.addEventListener("pointerdown", once, { once: true });
    window.addEventListener("keydown", once, { once: true });
    return () => {
      window.removeEventListener("pointerdown", once);
      window.removeEventListener("keydown", once);
    };
  }, []);

  // Avisa o que for novo desde o último aviso (inclusive o que concluiu com o sistema fechado).
  useEffect(() => {
    if (!enabled || rows.length === 0) return;
    const fresh = takeNewConclusions(rows);
    if (fresh.length === 0) return;
    const p = getNoticePrefs();

    if (fresh.length <= 3) {
      for (const r of fresh) {
        toast.success(`${r.client_name} concluiu a parametrização`, {
          description: `Formulário enviado pelo contador (${fmtWhen(r.completed_at)}). Próximo passo: agendar o treinamento.`,
          action: { label: "Agendar treino", onClick: () => openRef.current(r.id, "agendar") },
          cancel: { label: "Ver", onClick: () => openRef.current(r.id) },
          duration: 15_000,
        });
      }
    } else {
      toast.success(`${fresh.length} parametrizações concluídas`, {
        description: "Enquanto você estava fora. Veja no sino ou na coluna Concluído.",
        action: { label: "Ver quadro", onClick: () => navigate({ to: "/parametrizacao" }) },
        duration: 15_000,
      });
    }

    if (p.sound) chime();

    if (
      p.desktop &&
      desktopSupported() &&
      Notification.permission === "granted" &&
      document.hidden
    ) {
      const items = fresh.length <= 3 ? fresh : [fresh[0]];
      for (const r of items) {
        const n = new Notification(
          fresh.length <= 3
            ? "Parametrização concluída"
            : `${fresh.length} parametrizações concluídas`,
          {
            body:
              fresh.length <= 3
                ? `${r.client_name} enviou o formulário.`
                : "Abra o quadro para ver.",
            tag: `sc-concluido-${r.id}`,
            icon: "/favicon.png",
          },
        );
        n.onclick = () => {
          window.focus();
          if (fresh.length <= 3) openRef.current(r.id);
          else navigate({ to: "/parametrizacao" });
          n.close();
        };
      }
    }
  }, [rows, enabled, navigate]);

  // "(N) Título" na aba enquanto houver concluídos não vistos.
  const count = enabled ? unread.length : 0;
  useEffect(() => {
    const strip = (t: string) => t.replace(/^\(\d+\)\s/, "");
    const apply = () => {
      const base = strip(document.title);
      const want = count > 0 ? `(${count}) ${base}` : base;
      if (document.title !== want) document.title = want;
    };
    apply();
    const el = document.querySelector("title");
    const mo = new MutationObserver(apply);
    if (el) mo.observe(el, { childList: true, characterData: true, subtree: true });
    return () => {
      mo.disconnect();
      document.title = strip(document.title);
    };
  }, [count]);

  if (!enabled) return null;
  return (
    <ConclusionBell
      rows={rows}
      unread={unread}
      prefs={prefs}
      onOpen={(id) => openRef.current(id)}
    />
  );
}

function ConclusionBell({
  rows,
  unread,
  prefs,
  onOpen,
}: {
  rows: ConcludedRow[];
  unread: ConcludedRow[];
  prefs: { sound: boolean; desktop: boolean };
  onOpen: (id: string) => void;
}) {
  const permission = desktopSupported() ? Notification.permission : "unsupported";
  const n = unread.length;
  const [open, setOpen] = useState(false);

  async function toggleDesktop(on: boolean) {
    if (on && desktopSupported() && Notification.permission === "default") {
      const res = await Notification.requestPermission();
      if (res !== "granted") {
        setNoticePrefs({ desktop: false });
        return;
      }
    }
    setNoticePrefs({ desktop: on });
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative h-9 w-9 rounded-xl"
          aria-label={
            n === 1
              ? "1 parametrização concluída não vista"
              : n > 1
                ? `${n} parametrizações concluídas não vistas`
                : "Avisos de parametrização"
          }
          onClick={unlockAudio}
        >
          {n > 0 ? (
            <BellRing className="h-5 w-5 text-primary" />
          ) : (
            <Bell className="h-5 w-5 text-muted-foreground" />
          )}
          {n > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] rounded-full bg-primary px-1 text-[10px] font-bold leading-[18px] text-primary-foreground text-center">
              {n > 99 ? "99+" : n}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" side="right" className="w-80 p-0">
        <div className="flex items-center justify-between gap-2 border-b px-3 py-2.5">
          <div>
            <p className="text-sm font-semibold">Concluídos pelo contador</p>
            <p className="text-[11px] text-muted-foreground">
              {n > 0 ? `${n} novo${n === 1 ? "" : "s"}` : "Nada novo"}
            </p>
          </div>
          {n > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 gap-1 text-xs"
              onClick={() => markAllConclusionsSeen(rows)}
            >
              <CheckCheck className="h-3.5 w-3.5" /> Marcar como vistos
            </Button>
          )}
        </div>
        <ul className="max-h-72 overflow-y-auto divide-y">
          {unread.length === 0 ? (
            <li className="px-3 py-6 text-center text-xs text-muted-foreground">
              Quando um contador concluir o formulário, ele aparece aqui.
            </li>
          ) : (
            unread.slice(0, 30).map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onOpen(r.id);
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-muted/60"
                  title={r.client_name}
                >
                  <span className="block text-xs font-medium leading-snug line-clamp-2 break-words">
                    {r.client_name}
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    {fmtWhen(r.completed_at)}
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
        <div className="space-y-2 border-t px-3 py-2.5 text-xs">
          <label className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5">
              <Volume2 className="h-3.5 w-3.5 text-muted-foreground" /> Som ao concluir
            </span>
            <Switch
              checked={prefs.sound}
              onCheckedChange={(v) => {
                setNoticePrefs({ sound: v });
                if (v) {
                  unlockAudio();
                  chime();
                }
              }}
            />
          </label>
          <label className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5">
              <Bell className="h-3.5 w-3.5 text-muted-foreground" /> Notificação do Windows
            </span>
            <Switch
              checked={prefs.desktop && permission === "granted"}
              disabled={permission === "denied" || permission === "unsupported"}
              onCheckedChange={(v) => void toggleDesktop(v)}
            />
          </label>
          {permission === "denied" && (
            <p className="text-[11px] text-muted-foreground">
              Bloqueada no navegador. Libere em: cadeado ao lado do endereço → Notificações →
              Permitir.
            </p>
          )}
          {permission === "default" && prefs.desktop && (
            <p className="text-[11px] text-muted-foreground">
              Ligue a chave para o navegador pedir permissão.
            </p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
